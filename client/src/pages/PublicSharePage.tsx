import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  FileText,
  Lock,
  Eye,
  MessageSquare,
  MapPin,
  Calendar,
  Clock,
  Sun,
  Moon,
  Tag,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import { shareApi } from "@/api/shares";
import { useThemeStore } from "@/store/themeStore";
import {
  AnchoredNoteViewer,
  CommentPanel,
} from "@/components/notes";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingScreen,
} from "@/components/ui";
import type {
  CommentAnchor,
  PublicSharePayload,
  ShareReactionKey,
} from "@/types";
import { formatSmartDate, getLanguageLabel } from "@/utils";
import { cn } from "@/lib/utils";

const GUEST_NAME_KEY = "memostack-guest-name";
const GUEST_TOKEN_KEY = "memostack-guest-token";

export default function PublicSharePage() {
  const { shareToken = "" } = useParams<{ shareToken: string }>();
  const { isDarkMode, toggleTheme } = useThemeStore();

  const [payload, setPayload] = useState<PublicSharePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [passcode, setPasscode] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [guestName, setGuestName] = useState<string>(
    () => localStorage.getItem(GUEST_NAME_KEY) || "",
  );
  const [guestToken, setGuestToken] = useState<string | null>(() =>
    localStorage.getItem(GUEST_TOKEN_KEY),
  );
  const [reactedKeys, setReactedKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`memostack-reacted-${shareToken}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [isPinMode, setIsPinMode] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<CommentAnchor | null>(
    null,
  );
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);

  const accessStorageKey = `memostack-share-access:${shareToken}`;

  const fetchShare = useCallback(
    async (countView = true) => {
      if (!shareToken) return;
      setLoadError(null);
      try {
        const accessToken = sessionStorage.getItem(accessStorageKey);
        const data = await shareApi.getPublic(shareToken, {
          accessToken,
          guestToken,
          countView,
        });
        setPayload(data);
      } catch (err: unknown) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Liên kết chia sẻ không tồn tại hoặc đã hết hạn",
        );
      } finally {
        setIsLoading(false);
      }
    },
    [shareToken, accessStorageKey, guestToken],
  );

  useEffect(() => {
    setIsLoading(true);
    fetchShare(true);
  }, [fetchShare]);

  const handleGuestNameChange = (name: string) => {
    setGuestName(name);
    localStorage.setItem(GUEST_NAME_KEY, name);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || isUnlocking) return;
    setIsUnlocking(true);
    try {
      const res = await shareApi.unlockPublic(shareToken, passcode.trim());
      sessionStorage.setItem(accessStorageKey, res.accessToken);
      setPasscode("");
      await fetchShare(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Mật khẩu không chính xác",
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleSelectAnchor = (anchor: CommentAnchor) => {
    setPendingAnchor(anchor);
    setIsPinMode(false);
  };

  const handleSubmitComment = async (formPayload: {
    authorName?: string;
    content: string;
    rating?: number | null;
    parentId?: string | null;
    anchor?: CommentAnchor;
    website?: string;
  }) => {
    const accessToken = sessionStorage.getItem(accessStorageKey);
    const res = await shareApi.createPublicComment(
      shareToken,
      {
        ...formPayload,
        guestToken,
      },
      accessToken,
    );
    if (res.guestToken) {
      localStorage.setItem(GUEST_TOKEN_KEY, res.guestToken);
      setGuestToken(res.guestToken);
    }
    toast.success("Đã gửi bình luận");
    await fetchShare(false);
    setActiveCommentId(res.comment._id);
  };

  const handleEditGuestComment = async (commentId: string, text: string) => {
    if (!guestToken) return;
    await shareApi.updateGuestComment(shareToken, commentId, text, guestToken);
    toast.success("Đã cập nhật bình luận");
    await fetchShare(false);
  };

  const handleDeleteGuestComment = async (commentId: string) => {
    if (!guestToken) return;
    await shareApi.deleteGuestComment(shareToken, commentId, guestToken);
    toast.success("Đã xóa bình luận");
    await fetchShare(false);
  };

  const handleReact = async (key: ShareReactionKey) => {
    const accessToken = sessionStorage.getItem(accessStorageKey);
    const alreadyReacted = reactedKeys.includes(key);
    const action = alreadyReacted ? "remove" : "add";
    try {
      const res = await shareApi.togglePublicReaction(
        shareToken,
        key,
        action,
        accessToken,
      );
      const nextKeys = alreadyReacted
        ? reactedKeys.filter((k) => k !== key)
        : [...reactedKeys, key];
      setReactedKeys(nextKeys);
      localStorage.setItem(
        `memostack-reacted-${shareToken}`,
        JSON.stringify(nextKeys),
      );
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              share: {
                ...prev.share,
                reactions: res.reactions,
              },
            }
          : prev,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể cập nhật reaction",
      );
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-[var(--animal-bg)] flex items-center justify-center p-4">
        <LoadingScreen text="Đang tải ghi chú chia sẻ..." />
      </div>
    );
  }

  if (loadError || !payload) {
    return (
      <div className="min-h-[100dvh] bg-[var(--animal-bg)] flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <EmptyState
            icon="alert"
            title="Không thể mở liên kết chia sẻ"
            description={loadError || "Liên kết không hợp lệ hoặc đã bị tắt."}
            action={{
              label: "Về trang chủ MemoStack",
              onClick: () => {
                window.location.href = "/";
              },
            }}
          />
        </div>
      </div>
    );
  }

  if (payload.locked) {
    return (
      <div className="min-h-[100dvh] bg-[var(--animal-bg)] flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[14px] bg-[var(--animal-primary-bg)] text-[var(--animal-primary)]">
              <Lock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-lg text-[var(--animal-text)] truncate">
                {payload.share.title || "Ghi chú được bảo vệ"}
              </h1>
              <p className="text-xs text-[var(--animal-text-muted)]">
                Nhập mật khẩu do tác giả cung cấp để xem ghi chú này.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <Input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Nhập mật khẩu..."
              aria-label="Mật khẩu xem ghi chú"
              autoFocus
            />
            <Button
              type="submit"
              disabled={isUnlocking || !passcode.trim()}
              className="w-full"
            >
              {isUnlocking ? "Đang kiểm tra..." : "Mở khóa ghi chú"}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const note = payload.note!;
  const share = payload.share;
  const canComment = share.permission === "comment";
  const hasCustomColor = Boolean(note.color);
  const showSidePanel = canComment || Boolean(share.allowReactions);

  return (
    <div className="min-h-[100dvh] bg-[var(--animal-bg)] text-[var(--animal-text)]">
      {/* Top public bar */}
      <header className="sticky top-0 z-30 border-b-[1.5px] border-[var(--animal-border-subtle)] bg-card pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-[12px] bg-[var(--animal-primary)] flex items-center justify-center shrink-0">
              <FileText className="h-4 w-4 text-white" />
            </div>
            <span className="font-extrabold text-base text-[var(--animal-text)] truncate">
              MemoStack Share
            </span>
          </Link>

          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
            <Badge variant="secondary" className="gap-1 text-xs whitespace-nowrap">
              {canComment ? (
                <>
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Xem &amp; Đánh giá</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Chỉ xem</span>
                </>
              )}
            </Badge>

            {canComment && (
              <Button
                type="button"
                variant={isPinMode ? "default" : "outline"}
                size="sm"
                aria-label={isPinMode ? "Đang ghim vị trí" : "Ghim vị trí góp ý"}
                onClick={() => setIsPinMode((v) => !v)}
                aria-pressed={isPinMode}
                className="gap-1.5 h-8 px-2.5 sm:px-3 text-xs whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{isPinMode ? "Đang ghim..." : "Ghim vị trí"}</span>
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={isDarkMode ? "Chế độ sáng" : "Chế độ tối"}
              onClick={toggleTheme}
            >
              {isDarkMode ? (
                <Sun className="h-4 w-4 text-[var(--animal-warning)]" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={cn(
          "mx-auto p-4 sm:p-6 gap-6",
          showSidePanel
            ? "max-w-7xl grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] items-start"
            : "max-w-4xl",
        )}
      >
        <div className="space-y-4 min-w-0">
          {/* Note header */}
          <div className="space-y-2.5">
            <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)] break-words">
              {note.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[var(--animal-text-muted)]">
              {share.authorName && (
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--animal-text-body)]">
                  <User className="h-3.5 w-3.5" />
                  {share.authorName}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatSmartDate(note.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Cập nhật {formatSmartDate(note.updatedAt)}
              </span>
              {typeof share.viewCount === "number" && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Eye className="h-3.5 w-3.5" />
                  {share.viewCount} lượt xem
                </span>
              )}
              {note.format === "code" && (
                <Badge variant="outline">
                  Code • {getLanguageLabel(note.language)}
                </Badge>
              )}
            </div>

            {note.tags && note.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {note.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    <Tag className="h-3 w-3" />
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {canComment && (
            <p className="text-xs text-[var(--animal-text-muted)]">
              Mẹo: Bạn có thể <strong>bôi đen đoạn chữ</strong> để bình luận
              trực tiếp hoặc bật nút <strong>Ghim vị trí</strong> để chấm điểm
              bất kỳ trên bài viết / code / sơ đồ.
            </p>
          )}

          {/* Note body */}
          <article
            className={cn(
              "rounded-[24px] border-[1.5px] border-[var(--animal-border)]/70 bg-card p-5 sm:p-8 min-h-[300px]",
              hasCustomColor && "border-[#4a3520]/15",
            )}
            style={note.color ? { backgroundColor: note.color } : undefined}
          >
            <AnchoredNoteViewer
              content={note.content}
              format={note.format}
              language={note.language}
              hasCustomColor={hasCustomColor}
              comments={payload.comments || []}
              canComment={canComment}
              isPinMode={isPinMode}
              activeCommentId={activeCommentId}
              pendingAnchor={pendingAnchor}
              onSelectAnchor={handleSelectAnchor}
              onSelectComment={(id) => setActiveCommentId(id)}
            />
          </article>
        </div>

        {/* Comments & Reactions column */}
        {showSidePanel && (
          <div className="lg:sticky lg:top-20">
            <CommentPanel
              mode="public"
              comments={payload.comments || []}
              ratingSummary={payload.ratingSummary}
              reactions={share.reactions}
              allowReactions={share.allowReactions}
              allowRating={share.allowRating}
              canComment={canComment}
              activeCommentId={activeCommentId}
              pendingAnchor={pendingAnchor}
              guestName={guestName}
              onGuestNameChange={handleGuestNameChange}
              onClearPendingAnchor={() => setPendingAnchor(null)}
              onSelectComment={(id) => setActiveCommentId(id)}
              onSubmitComment={handleSubmitComment}
              onReact={handleReact}
              onEditGuestComment={handleEditGuestComment}
              onDeleteComment={handleDeleteGuestComment}
            />
          </div>
        )}
      </main>
    </div>
  );
}
