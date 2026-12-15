import { useEffect, useState } from "react";
import {
  Share2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Lock,
  Eye,
  MessageSquare,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button, Input, Label, Select, Switch } from "@/components/ui";
import {
  useNoteShare,
  useUpsertNoteShare,
  useRegenerateShareToken,
  useRevokeNoteShare,
} from "@/hooks";
import type { SharePermission } from "@/types";

interface ShareNoteModalProps {
  noteId: string;
  noteTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ShareNoteModal({
  noteId,
  noteTitle,
  open,
  onOpenChange,
}: ShareNoteModalProps) {
  const { data, isLoading } = useNoteShare(open ? noteId : "");
  const upsertShare = useUpsertNoteShare(noteId);
  const regenerate = useRegenerateShareToken(noteId);
  const revoke = useRevokeNoteShare(noteId);

  const share = data?.share || null;

  const [permission, setPermission] = useState<SharePermission>("view");
  const [allowRating, setAllowRating] = useState(true);
  const [allowReactions, setAllowReactions] = useState(true);
  const [showAuthorName, setShowAuthorName] = useState(true);
  const [expiryPreset, setExpiryPreset] = useState<
    "never" | "24h" | "7d" | "30d" | "keep"
  >("never");
  const [passcodeInput, setPasscodeInput] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (share) {
      setPermission(share.permission);
      setAllowRating(share.allowRating);
      setAllowReactions(share.allowReactions);
      setShowAuthorName(share.showAuthorName);
      setExpiryPreset(share.expiresAt ? "keep" : "never");
      setPasscodeInput("");
    } else {
      setPermission("view");
      setAllowRating(true);
      setAllowReactions(true);
      setShowAuthorName(true);
      setExpiryPreset("never");
      setPasscodeInput("");
    }
  }, [share, open]);

  const shareUrl = share
    ? `${window.location.origin}/s/${share.shareToken}`
    : "";

  const computeExpiresAt = (): string | null | undefined => {
    if (expiryPreset === "keep") return undefined;
    if (expiryPreset === "never") return null;
    const hours =
      expiryPreset === "24h" ? 24 : expiryPreset === "7d" ? 24 * 7 : 24 * 30;
    return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  };

  const handleSave = async (forceActive?: boolean) => {
    const saved = await upsertShare.mutateAsync({
      isActive: forceActive !== undefined ? forceActive : share ? share.isActive : true,
      permission,
      allowRating,
      allowReactions,
      showAuthorName,
      expiresAt: computeExpiresAt(),
      passcode: passcodeInput.trim() || undefined,
    });
    setPasscodeInput("");
    toast.success(
      saved.isActive
        ? "Đã cập nhật liên kết chia sẻ"
        : "Đã lưu cài đặt (đang tạm tắt)",
    );
  };

  const handleClearPasscode = async () => {
    await upsertShare.mutateAsync({ clearPasscode: true });
    toast.success("Đã gỡ mật khẩu chia sẻ");
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Đã sao chép liên kết chia sẻ");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không thể sao chép liên kết");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-0.75rem)] max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6 space-y-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-[var(--animal-primary)]" />
            Chia sẻ ghi chú công khai
          </DialogTitle>
        </DialogHeader>

        <p className="text-xs sm:text-sm text-[var(--animal-text-muted)] truncate">
          Ghi chú: <strong className="text-[var(--animal-text)]">{noteTitle}</strong>
        </p>

        {isLoading ? (
          <p className="text-sm text-[var(--animal-text-muted)] py-6 text-center">
            Đang tải cài đặt chia sẻ...
          </p>
        ) : (
          <div className="space-y-4">
            {/* Share Link Box */}
            {share && share.isActive ? (
              <div className="rounded-[18px] border border-[var(--animal-primary)]/45 bg-[var(--animal-primary-bg)]/75 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--animal-text)]">
                  <span>Liên kết đang hoạt động (không cần đăng nhập)</span>
                  <span className="tabular-nums text-[var(--animal-text-muted)]">
                    {share.viewCount} lượt xem
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input readOnly value={shareUrl} className="flex-1 text-xs" />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Sao chép liên kết"
                    onClick={handleCopy}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-[var(--animal-success)]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Mở liên kết ở tab mới"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--animal-border)] bg-card text-[var(--animal-text)] hover:bg-[var(--animal-bg-secondary)]"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => regenerate.mutate()}
                    disabled={regenerate.isPending}
                    className="gap-1 text-xs h-8"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Đổi link mới</span>
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => revoke.mutate()}
                    disabled={revoke.isPending}
                    className="text-xs h-8 ml-auto"
                  >
                    Tắt chia sẻ
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3.5 flex items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-[var(--animal-text-body)]">
                  Ghi chú hiện đang ở chế độ riêng tư. Bật chia sẻ để tạo link
                  công khai.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSave(true)}
                  disabled={upsertShare.isPending}
                >
                  Bật chia sẻ
                </Button>
              </div>
            )}

            {/* Permission selector */}
            <div className="space-y-2">
              <Label>Quyền của người xem (khách không cần đăng nhập)</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPermission("view")}
                  aria-pressed={permission === "view"}
                  className={`rounded-[16px] border-2 p-3 text-left transition-colors ${
                    permission === "view"
                      ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]"
                      : "border-[var(--animal-border-subtle)] bg-card hover:border-[var(--animal-border-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-sm text-[var(--animal-text)]">
                    <Eye className="h-4 w-4 text-[var(--animal-primary)]" />
                    <span>Chỉ xem</span>
                  </div>
                  <p className="text-xs text-[var(--animal-text-muted)] mt-1">
                    Đọc nội dung, công thức &amp; sơ đồ, không bình luận.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPermission("comment")}
                  aria-pressed={permission === "comment"}
                  className={`rounded-[16px] border-2 p-3 text-left transition-colors ${
                    permission === "comment"
                      ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]"
                      : "border-[var(--animal-border-subtle)] bg-card hover:border-[var(--animal-border-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-sm text-[var(--animal-text)]">
                    <MessageSquare className="h-4 w-4 text-[var(--animal-primary)]" />
                    <span>Xem &amp; Đánh giá</span>
                  </div>
                  <p className="text-xs text-[var(--animal-text-muted)] mt-1">
                    Cho phép bình luận chung, bôi đen hoặc ghim vị trí bất kỳ.
                  </p>
                </button>
              </div>
            </div>

            {/* Extra toggles */}
            <div className="space-y-2.5 rounded-[16px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="share-show-author">Hiển thị tên tác giả</Label>
                <Switch
                  id="share-show-author"
                  checked={showAuthorName}
                  onCheckedChange={setShowAuthorName}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="share-reactions">Cho phép thả Reaction</Label>
                <Switch
                  id="share-reactions"
                  checked={allowReactions}
                  onCheckedChange={setAllowReactions}
                />
              </div>
              {permission === "comment" && (
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="share-rating">Cho phép chấm sao (1–5)</Label>
                  <Switch
                    id="share-rating"
                    checked={allowRating}
                    onCheckedChange={setAllowRating}
                  />
                </div>
              )}
            </div>

            {/* Expiry & Passcode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="share-expiry">Thời hạn liên kết</Label>
                <Select
                  id="share-expiry"
                  value={expiryPreset}
                  onChange={(e) =>
                    setExpiryPreset(
                      e.target.value as "never" | "24h" | "7d" | "30d" | "keep",
                    )
                  }
                >
                  {share?.expiresAt && (
                    <option value="keep">
                      Giữ hạn cũ ({new Date(share.expiresAt).toLocaleDateString("vi-VN")})
                    </option>
                  )}
                  <option value="never">Không giới hạn</option>
                  <option value="24h">Sau 24 giờ</option>
                  <option value="7d">Sau 7 ngày</option>
                  <option value="30d">Sau 30 ngày</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="share-passcode" className="flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    {share?.hasPasscode
                      ? "Đổi mật khẩu (đang khóa)"
                      : "Đặt mật khẩu (tùy chọn)"}
                  </span>
                </Label>
                <div className="flex gap-1.5">
                  <Input
                    id="share-passcode"
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder={
                      share?.hasPasscode ? "Nhập mới nếu đổi..." : "Để trống nếu mở..."
                    }
                    className="flex-1"
                  />
                  {share?.hasPasscode && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleClearPasscode}
                    >
                      Gỡ
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button
            onClick={() => handleSave()}
            disabled={upsertShare.isPending || isLoading}
          >
            {upsertShare.isPending ? "Đang lưu..." : "Lưu cài đặt chia sẻ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
