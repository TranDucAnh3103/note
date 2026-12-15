import { useEffect, useRef, useState } from "react";
import { MessageSquarePlus, MapPin } from "lucide-react";
import NoteRenderer from "./NoteRenderer";
import type { CommentAnchor, NoteCommentItem, NoteFormat } from "@/types";
import { cn } from "@/lib/utils";

interface AnchoredNoteViewerProps {
  content: string;
  format?: NoteFormat;
  language?: string | null;
  hasCustomColor?: boolean;
  comments?: NoteCommentItem[];
  canComment?: boolean;
  isPinMode?: boolean;
  activeCommentId?: string | null;
  pendingAnchor?: CommentAnchor | null;
  onSelectAnchor?: (anchor: CommentAnchor) => void;
  onSelectComment?: (commentId: string) => void;
  onToggleCheckbox?: (index: number, nextChecked: boolean) => void;
  onWikiLinkClick?: (title: string) => void;
  className?: string;
}

interface SelectionBubble {
  top: number;
  left: number;
  anchor: CommentAnchor;
}

const clampPercent = (val: number) =>
  Math.min(97, Math.max(3, Math.round(val * 100) / 100));

const findBlockIndex = (
  rootEl: HTMLElement | null,
  target: Node | null,
): number | null => {
  if (!rootEl || !target) return null;
  const contentRoot = rootEl.querySelector(".note-content");
  if (!contentRoot) return null;
  const blocks = Array.from(contentRoot.children);
  const el = target instanceof Element ? target : target.parentElement;
  if (!el) return null;
  for (let i = 0; i < blocks.length; i += 1) {
    if (blocks[i] === el || blocks[i].contains(el)) {
      return i;
    }
  }
  return null;
};

export default function AnchoredNoteViewer({
  content,
  format = "markdown",
  language = null,
  hasCustomColor = false,
  comments = [],
  canComment = false,
  isPinMode = false,
  activeCommentId = null,
  pendingAnchor = null,
  onSelectAnchor,
  onSelectComment,
  onToggleCheckbox,
  onWikiLinkClick,
  className,
}: AnchoredNoteViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectionBubble, setSelectionBubble] =
    useState<SelectionBubble | null>(null);

  useEffect(() => {
    if (!canComment || isPinMode) {
      setSelectionBubble(null);
    }
  }, [canComment, isPinMode]);

  const handleTextSelection = () => {
    if (!canComment || isPinMode || !onSelectAnchor) return;
    const container = containerRef.current;
    if (!container) return;

    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setSelectionBubble(null);
      return;
    }

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) {
      setSelectionBubble(null);
      return;
    }

    const exact = sel.toString().trim();
    if (exact.length < 2) {
      setSelectionBubble(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      setSelectionBubble(null);
      return;
    }

    const xPercent = clampPercent(
      ((rect.right - containerRect.left) / Math.max(containerRect.width, 1)) *
        100,
    );
    const yPercent = clampPercent(
      ((rect.top - containerRect.top + rect.height / 2) /
        Math.max(containerRect.height, 1)) *
        100,
    );

    const blockEl =
      range.startContainer instanceof Element
        ? range.startContainer
        : range.startContainer.parentElement;
    const fullBlockText = blockEl?.textContent || "";
    const matchIdx = fullBlockText.indexOf(exact);
    const prefix =
      matchIdx > 0
        ? fullBlockText.slice(Math.max(0, matchIdx - 40), matchIdx)
        : null;
    const suffix =
      matchIdx >= 0
        ? fullBlockText.slice(
            matchIdx + exact.length,
            matchIdx + exact.length + 40,
          )
        : null;

    const bubbleTop = Math.max(8, rect.top - containerRect.top - 42);
    const bubbleLeft = Math.min(
      Math.max(12, rect.left - containerRect.left + rect.width / 2 - 75),
      Math.max(12, containerRect.width - 170),
    );

    setSelectionBubble({
      top: bubbleTop,
      left: bubbleLeft,
      anchor: {
        type: "text-quote",
        blockIndex: findBlockIndex(container, range.startContainer),
        exact: exact.slice(0, 300),
        prefix,
        suffix,
        xPercent,
        yPercent,
      },
    });
  };

  const handlePinOverlayClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!canComment || !isPinMode || !onSelectAnchor) return;
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const xPercent = clampPercent(
      ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100,
    );
    const yPercent = clampPercent(
      ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100,
    );

    let lineNumber: number | null = null;
    const codePres = container.querySelectorAll(".memo-code-pre");
    for (const pre of Array.from(codePres)) {
      const preRect = pre.getBoundingClientRect();
      if (
        e.clientX >= preRect.left &&
        e.clientX <= preRect.right &&
        e.clientY >= preRect.top &&
        e.clientY <= preRect.bottom
      ) {
        lineNumber = Math.max(1, Math.floor((e.clientY - preRect.top) / 21.5) + 1);
        break;
      }
    }

    const overlayEl = e.currentTarget;
    overlayEl.style.pointerEvents = "none";
    const underlyingEl = document.elementFromPoint(e.clientX, e.clientY);
    overlayEl.style.pointerEvents = "auto";

    onSelectAnchor({
      type: "pin",
      blockIndex: findBlockIndex(container, underlyingEl),
      lineNumber,
      xPercent,
      yPercent,
    });
  };

  const positionedPins = comments.filter(
    (c) =>
      !c.parentId &&
      c.anchor &&
      (c.anchor.type === "pin" || c.anchor.type === "text-quote") &&
      typeof c.anchor.xPercent === "number" &&
      typeof c.anchor.yPercent === "number",
  );

  return (
    <div
      ref={containerRef}
      onMouseUp={handleTextSelection}
      onTouchEnd={handleTextSelection}
      className={cn(
        "relative select-text",
        isPinMode &&
          "ring-2 ring-[var(--animal-primary)]/60 rounded-[20px]",
        className,
      )}
    >
      {isPinMode && (
        <div className="mb-3 rounded-[14px] border border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)] px-3.5 py-2 text-xs font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0" />
          <span>
            Chế độ ghim vị trí đang bật — Nhấp vào bất kỳ điểm nào trên nội dung
            để đặt bình luận tại vị trí đó.
          </span>
        </div>
      )}

      <div className="relative">
        <NoteRenderer
          content={content}
          format={format}
          language={language}
          hasCustomColor={hasCustomColor}
          onToggleCheckbox={onToggleCheckbox}
          onWikiLinkClick={onWikiLinkClick}
        />

        {canComment && isPinMode && (
          <button
            type="button"
            onClick={handlePinOverlayClick}
            aria-label="Chọn vị trí trên ghi chú để ghim bình luận"
            className="absolute inset-0 z-10 cursor-crosshair bg-transparent rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]"
          />
        )}
      </div>

      {/* Floating selection comment button */}
      {selectionBubble && (
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSelectAnchor?.(selectionBubble.anchor);
            setSelectionBubble(null);
            window.getSelection()?.removeAllRanges();
          }}
          style={{
            top: `${selectionBubble.top}px`,
            left: `${selectionBubble.left}px`,
          }}
          className="absolute z-30 inline-flex items-center gap-1.5 rounded-full bg-[var(--animal-primary)] px-3.5 py-1.5 text-xs font-bold text-white shadow-[var(--animal-shadow-base)] hover:bg-[var(--animal-primary-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <span>Bình luận đoạn này</span>
        </button>
      )}

      {/* Existing anchored pin markers */}
      {positionedPins.map((comment, idx) => {
        const isActive = activeCommentId === comment._id;
        const isResolved = comment.status === "resolved";
        const labelNumber = comment.pinNumber ?? idx + 1;
        return (
          <button
            key={comment._id}
            type="button"
            data-pin-marker="true"
            onClick={(e) => {
              e.stopPropagation();
              onSelectComment?.(comment._id);
            }}
            style={{
              left: `${comment.anchor.xPercent}%`,
              top: `${comment.anchor.yPercent}%`,
            }}
            title={`${comment.authorName}: ${comment.content}`}
            aria-label={`Ghim bình luận số ${labelNumber} của ${comment.authorName}`}
            className={cn(
              "absolute z-20 -translate-x-1/2 -translate-y-1/2 h-7 min-w-[28px] px-1.5 rounded-full border-2 border-white text-[11px] font-black tabular-nums shadow-[var(--animal-shadow-base)] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]",
              isResolved
                ? "bg-[var(--animal-success)] text-white opacity-85"
                : "bg-[var(--animal-primary)] text-white",
              isActive &&
                "scale-115 ring-4 ring-[var(--animal-focus-yellow)]/70 z-30",
            )}
          >
            #{labelNumber}
          </button>
        );
      })}

      {/* Pending draft pin preview */}
      {pendingAnchor &&
        typeof pendingAnchor.xPercent === "number" &&
        typeof pendingAnchor.yPercent === "number" && (
          <span
            aria-hidden="true"
            style={{
              left: `${pendingAnchor.xPercent}%`,
              top: `${pendingAnchor.yPercent}%`,
            }}
            className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 h-7 w-7 rounded-full border-2 border-white bg-[var(--animal-focus-yellow)] text-[#4a3520] text-xs font-black flex items-center justify-center shadow-[var(--animal-shadow-base)]"
          >
            +
          </span>
        )}
    </div>
  );
}
