import AiTaskStatus from "./AiTaskStatus";
import { useMemo, useState } from "react";
import {
  Star,
  ThumbsUp,
  Lightbulb,
  Heart,
  Flame,
  MessageSquare,
  MapPin,
  Quote,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Pencil,
  Reply,
  Send,
  Bot,
  X,
} from "lucide-react";
import { Button, Input, Badge } from "@/components/ui";
import type {
  AiCommentSummary,
  AiCommentScope,
  CommentAnchor,
  NoteCommentItem,
  RatingSummary,
  ShareReactionKey,
  ShareReactions,
} from "@/types";
import { formatSmartDate } from "@/utils";
import { cn } from "@/lib/utils";

interface CommentPanelProps {
  mode: "public" | "owner";
  comments: NoteCommentItem[];
  ratingSummary?: RatingSummary;
  reactions?: ShareReactions;
  allowReactions?: boolean;
  allowRating?: boolean;
  canComment?: boolean;
  activeCommentId?: string | null;
  pendingAnchor?: CommentAnchor | null;
  guestName?: string;
  onGuestNameChange?: (name: string) => void;
  onClearPendingAnchor?: () => void;
  onSelectComment?: (commentId: string) => void;
  onSubmitComment: (payload: {
    authorName?: string;
    content: string;
    rating?: number | null;
    parentId?: string | null;
    anchor?: CommentAnchor;
    website?: string;
  }) => Promise<void>;
  onReact?: (key: ShareReactionKey) => void;
  onUpdateStatus?: (commentId: string, status: "open" | "resolved") => void;
  onDeleteComment?: (commentId: string) => void;
  onEditGuestComment?: (commentId: string, content: string) => Promise<void>;
  onAiSummarizeComments?: (scope: AiCommentScope) => Promise<AiCommentSummary | null>;
}

const REACTION_ITEMS: Array<{
  key: ShareReactionKey;
  label: string;
  icon: typeof ThumbsUp;
}> = [
  { key: "like", label: "Hữu ích", icon: ThumbsUp },
  { key: "idea", label: "Hay quá", icon: Lightbulb },
  { key: "love", label: "Yêu thích", icon: Heart },
  { key: "fire", label: "Tuyệt vời", icon: Flame },
];

type FilterTab = "all" | "anchored" | "general" | "open";

export default function CommentPanel({
  mode,
  comments,
  ratingSummary,
  reactions,
  allowReactions = true,
  allowRating = true,
  canComment = true,
  activeCommentId = null,
  pendingAnchor = null,
  guestName = "",
  onGuestNameChange,
  onClearPendingAnchor,
  onSelectComment,
  onSubmitComment,
  onReact,
  onUpdateStatus,
  onDeleteComment,
  onEditGuestComment,
  onAiSummarizeComments,
}: CommentPanelProps) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [content, setContent] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const [summaryScope, setSummaryScope] = useState<AiCommentScope>("open");
  const [summaryError, setSummaryError] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [aiSummary, setAiSummary] = useState<AiCommentSummary | null>(null);

  const rootComments = useMemo(
    () => comments.filter((c) => !c.parentId),
    [comments],
  );

  const repliesByParent = useMemo(() => {
    const map = new Map<string, NoteCommentItem[]>();
    for (const c of comments) {
      if (!c.parentId) continue;
      const list = map.get(c.parentId) || [];
      list.push(c);
      map.set(c.parentId, list);
    }
    return map;
  }, [comments]);

  const filteredRoots = useMemo(() => {
    return rootComments.filter((c) => {
      if (filter === "anchored") {
        return c.anchor?.type === "pin" || c.anchor?.type === "text-quote";
      }
      if (filter === "general") {
        return !c.anchor || c.anchor.type === "note";
      }
      if (filter === "open") {
        return c.status !== "resolved";
      }
      return true;
    });
  }, [rootComments, filter]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmitComment({
        authorName: mode === "public" ? guestName : undefined,
        content: content.trim(),
        rating: allowRating ? rating : null,
        anchor: pendingAnchor || { type: "note" },
        website: honeypot,
      });
      setContent("");
      setRating(null);
      onClearPendingAnchor?.();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    if (!replyText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmitComment({
        authorName: mode === "public" ? guestName : undefined,
        content: replyText.trim(),
        parentId,
        website: honeypot,
      });
      setReplyText("");
      setReplyingToId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    if (!editingText.trim() || !onEditGuestComment) return;
    await onEditGuestComment(commentId, editingText.trim());
    setEditingId(null);
    setEditingText("");
  };

  const handleRunSummary = async () => {
    if (!onAiSummarizeComments || isSummarizing) return;
    setIsSummarizing(true);
    setSummaryError("");
    try {
      const res = await onAiSummarizeComments(summaryScope);
      if (res) setAiSummary(res);
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Không thể tổng hợp góp ý.");
    } finally {
      setIsSummarizing(false);
    }
  };

  return (
    <aside className="rounded-[24px] border-[1.5px] border-[var(--animal-border)]/75 bg-card p-4 sm:p-5 space-y-4">
      {/* Header + Rating Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[var(--animal-primary)]" />
          <h2 className="font-extrabold text-base text-[var(--animal-text)] tabular-nums">
            Đánh giá &amp; Bình luận ({rootComments.length})
          </h2>
        </div>

        {ratingSummary && ratingSummary.count > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--animal-warning)]/20 px-3 py-1 text-xs font-extrabold text-[#794f27] dark:text-[var(--animal-warning)] tabular-nums">
            <Star className="h-3.5 w-3.5 fill-current" />
            <span>
              {ratingSummary.average} / 5 ({ratingSummary.count})
            </span>
          </div>
        )}
      </div>

      {/* Reactions bar */}
      {allowReactions && reactions && (
        <div className="flex flex-wrap gap-1.5">
          {REACTION_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={!onReact}
              onClick={() => onReact?.(item.key)}
              aria-label={item.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/70 px-3 py-1 text-xs font-bold text-[var(--animal-text-body)] hover:border-[var(--animal-primary)] hover:text-[var(--animal-text)] transition-colors disabled:opacity-75"
            >
              <item.icon className="h-3.5 w-3.5 text-[var(--animal-primary)]" />
              <span>{item.label}</span>
              <span className="tabular-nums text-[var(--animal-text)]">
                {reactions[item.key] || 0}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Owner AI Summary Trigger */}
      {mode === "owner" && onAiSummarizeComments && rootComments.length > 0 && (
        <div className="space-y-2.5">
          <label className="flex items-center gap-2 text-sm">
            Phạm vi
            <select className="min-w-0 flex-1 rounded-lg border bg-background p-2"
              value={summaryScope} disabled={isSummarizing}
              onChange={(event) => {
                setSummaryScope(event.currentTarget.value as AiCommentScope);
                setAiSummary(null);
                setSummaryError("");
              }}>
              <option value="open">Đang mở</option>
              <option value="recent">Gần đây</option>
              <option value="all">Toàn bộ</option>
            </select>
          </label>
          {isSummarizing && <AiTaskStatus label="AI đang tổng hợp góp ý…" />}
          {summaryError && <p role="alert" className="text-sm text-destructive">{summaryError}</p>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRunSummary}
            disabled={isSummarizing}
            className="w-full gap-1.5"
          >
            <Bot className="h-4 w-4 text-[var(--animal-primary)]" />
            <span>
              {isSummarizing
                ? "9Router AI đang tổng hợp..."
                : "AI tổng hợp góp ý người xem"}
            </span>
          </Button>

          {aiSummary && (
            <div className="rounded-[18px] border border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)]/85 p-3.5 space-y-2 text-xs">
              <p className="font-bold text-[var(--animal-text)]">
                {aiSummary.summary}
              </p>
              <p>Đã đọc {aiSummary.scannedCount}/{aiSummary.total} góp ý.</p>
              {aiSummary.highlights.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--animal-text-muted)]">
                    Điểm nổi bật:
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--animal-text-body)]">
                    {aiSummary.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}
              {aiSummary.actionDetails.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--animal-text-muted)]">
                    Cần xem xét chỉnh sửa:
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--animal-text-body)]">
                    {aiSummary.actionDetails.map((item, index) => (
                      <li key={index}>
                        {item.text}
                        {item.commentIds.map((commentId, sourceIndex) => (
                          <button key={commentId} type="button" className="ml-2 underline"
                            onClick={() => onSelectComment?.(commentId)}>Góp ý {sourceIndex + 1}</button>
                        ))}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {aiSummary.suggestedEdits && (
                <details>
                  <summary className="cursor-pointer font-semibold">Đề xuất nội dung chỉnh sửa</summary>
                  <p className="whitespace-pre-wrap break-words">{aiSummary.suggestedEdits}</p>
                </details>
              )}
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      {canComment && (
        <form
          onSubmit={handlePost}
          className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/55 p-3 space-y-2.5"
        >
          {/* Honeypot anti-bot field */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {mode === "public" && (
            <Input
              value={guestName}
              onChange={(e) => onGuestNameChange?.(e.target.value)}
              placeholder="Tên của bạn (không cần đăng nhập)..."
              aria-label="Tên hiển thị của bạn"
              required
            />
          )}

          {pendingAnchor && pendingAnchor.type !== "note" && (
            <div className="flex items-start justify-between gap-2 rounded-[14px] border border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)] px-3 py-2 text-xs">
              <div className="flex items-start gap-1.5 min-w-0 text-[var(--animal-text)]">
                {pendingAnchor.type === "text-quote" ? (
                  <Quote className="h-3.5 w-3.5 text-[var(--animal-primary)] shrink-0 mt-0.5" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-[var(--animal-primary)] shrink-0 mt-0.5" />
                )}
                <span className="truncate font-semibold">
                  {pendingAnchor.type === "text-quote"
                    ? `"${pendingAnchor.exact}"`
                    : pendingAnchor.lineNumber
                      ? `Vị trí dòng code ~${pendingAnchor.lineNumber}`
                      : `Vị trí đã ghim (${Math.round(pendingAnchor.xPercent || 0)}%, ${Math.round(pendingAnchor.yPercent || 0)}%)`}
                </span>
              </div>
              <button
                type="button"
                aria-label="Bỏ chọn vị trí"
                onClick={onClearPendingAnchor}
                className="rounded-full p-0.5 text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            placeholder={
              pendingAnchor && pendingAnchor.type !== "note"
                ? "Viết nhận xét cho vị trí đã chọn..."
                : "Viết bình luận hoặc đánh giá về ghi chú này..."
            }
            aria-label="Nội dung bình luận"
            className="w-full resize-none rounded-[14px] border border-[var(--animal-border)] bg-[var(--animal-bg-input)] px-3 py-2 text-base sm:text-sm text-[var(--animal-text)] placeholder:text-[var(--animal-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {mode === "public" && allowRating ? (
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label="Đánh giá sao"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(rating === star ? null : star)}
                    aria-label={`${star} sao`}
                    aria-pressed={Boolean(rating && star <= rating)}
                    className="p-0.5 text-[var(--animal-warning)] hover:opacity-85"
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        rating && star <= rating
                          ? "fill-current"
                          : "opacity-35",
                      )}
                    />
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}

            <Button
              type="submit"
              size="sm"
              disabled={
                isSubmitting ||
                !content.trim() ||
                (mode === "public" && !guestName.trim())
              }
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isSubmitting ? "Đang gửi..." : "Gửi bình luận"}</span>
            </Button>
          </div>
        </form>
      )}

      {/* Filter tabs */}
      {rootComments.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "Tất cả" },
              { id: "anchored", label: "Theo vị trí" },
              { id: "general", label: "Chung" },
              { id: "open", label: "Chưa xử lý" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-bold transition-colors",
                filter === tab.id
                  ? "bg-[var(--animal-primary)] text-white"
                  : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)] hover:text-[var(--animal-text)]",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Comment list */}
      <div className="space-y-3 max-h-[540px] overflow-y-auto overscroll-contain pr-1">
        {filteredRoots.length === 0 ? (
          <p className="text-xs sm:text-sm text-[var(--animal-text-muted)] text-center py-6">
            Chưa có bình luận nào trong mục này.
          </p>
        ) : (
          filteredRoots.map((comment) => {
            const replies = repliesByParent.get(comment._id) || [];
            const isActive = activeCommentId === comment._id;
            const isResolved = comment.status === "resolved";

            return (
              <div
                key={comment._id}
                className={cn(
                  "rounded-[18px] border-[1.5px] p-3 space-y-2 transition-colors",
                  isActive
                    ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]/50"
                    : "border-[var(--animal-border-subtle)] bg-[var(--animal-bg-content)] hover:border-[var(--animal-border-hover)]",
                  isResolved && "opacity-75",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectComment?.(comment._id)}
                    className="flex flex-wrap items-center gap-1.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] rounded-lg"
                  >
                    {comment.pinNumber !== null && (
                      <span className="inline-flex items-center justify-center rounded-full bg-[var(--animal-primary)] px-2 py-0.5 text-[11px] font-black text-white tabular-nums">
                        #{comment.pinNumber}
                      </span>
                    )}
                    <span className="font-bold text-sm text-[var(--animal-text)] truncate">
                      {comment.authorName}
                    </span>
                    {comment.authorType === "owner" && (
                      <Badge variant="default" className="text-[10px]">
                        Tác giả
                      </Badge>
                    )}
                    {isResolved && (
                      <Badge variant="success" className="text-[10px]">
                        Đã xử lý
                      </Badge>
                    )}
                  </button>

                  <span className="text-[11px] text-[var(--animal-text-muted)] shrink-0">
                    {formatSmartDate(comment.createdAt)}
                  </span>
                </div>

                {comment.rating && (
                  <div className="flex items-center gap-0.5 text-[var(--animal-warning)]">
                    {Array.from({ length: comment.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                )}

                {comment.anchor?.type === "text-quote" &&
                  comment.anchor.exact && (
                    <div className="rounded-[10px] border-l-2 border-[var(--animal-primary)] bg-[var(--animal-bg-secondary)]/80 px-2.5 py-1 text-xs italic text-[var(--animal-text-muted)] line-clamp-2">
                      &ldquo;{comment.anchor.exact}&rdquo;
                    </div>
                  )}

                {comment.anchor?.type === "pin" && (
                  <div className="text-[11px] font-semibold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    <span>
                      {comment.anchor.lineNumber
                        ? `Ghim gần dòng ~${comment.anchor.lineNumber}`
                        : `Ghim tại (${Math.round(comment.anchor.xPercent || 0)}%, ${Math.round(comment.anchor.yPercent || 0)}%)`}
                    </span>
                  </div>
                )}

                {editingId === comment._id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      rows={2}
                      aria-label="Chỉnh sửa nội dung bình luận"
                      className="w-full resize-none rounded-[12px] border border-[var(--animal-border)] bg-[var(--animal-bg-input)] p-2 text-base sm:text-sm"
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSaveEdit(comment._id)}
                      >
                        Lưu
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--animal-text-body)] whitespace-pre-wrap break-words leading-relaxed">
                    {comment.content}
                  </p>
                )}

                {/* Action row */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  {canComment && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingToId(
                          replyingToId === comment._id ? null : comment._id,
                        );
                        setReplyText("");
                      }}
                      className="inline-flex items-center gap-1 font-bold text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)]"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      <span>Trả lời</span>
                    </button>
                  )}

                  {mode === "public" && comment.isMine && onEditGuestComment && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(comment._id);
                        setEditingText(comment.content);
                      }}
                      className="inline-flex items-center gap-1 font-bold text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Sửa</span>
                    </button>
                  )}

                  {mode === "owner" && onUpdateStatus && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStatus(
                          comment._id,
                          isResolved ? "open" : "resolved",
                        )
                      }
                      className="inline-flex items-center gap-1 font-bold text-[var(--animal-text-muted)] hover:text-[var(--animal-success-active)]"
                    >
                      {isResolved ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Mở lại</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Đã xử lý</span>
                        </>
                      )}
                    </button>
                  )}

                  {((mode === "owner" && onDeleteComment) ||
                    (mode === "public" &&
                      comment.isMine &&
                      onDeleteComment)) && (
                    <button
                      type="button"
                      onClick={() => onDeleteComment?.(comment._id)}
                      className="inline-flex items-center gap-1 font-bold text-[var(--animal-error)] hover:opacity-80 ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>

                {/* Replies */}
                {replies.length > 0 && (
                  <div className="mt-2 pl-3 border-l-2 border-[var(--animal-border-subtle)] space-y-2">
                    {replies.map((reply) => (
                      <div key={reply._id} className="text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--animal-text)] flex items-center gap-1">
                            {reply.authorName}
                            {reply.authorType === "owner" && (
                              <Badge variant="default" className="text-[10px]">
                                Tác giả
                              </Badge>
                            )}
                          </span>
                          <span className="text-[11px] text-[var(--animal-text-muted)]">
                            {formatSmartDate(reply.createdAt)}
                          </span>
                        </div>
                        <p className="text-[var(--animal-text-body)] whitespace-pre-wrap">
                          {reply.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline reply input */}
                {replyingToId === comment._id && (
                  <div className="pt-2 flex gap-2">
                    <Input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Viết phản hồi..."
                      aria-label="Nội dung phản hồi"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        isSubmitting ||
                        !replyText.trim() ||
                        (mode === "public" && !guestName.trim())
                      }
                      onClick={() => handleReply(comment._id)}
                    >
                      Gửi
                    </Button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
