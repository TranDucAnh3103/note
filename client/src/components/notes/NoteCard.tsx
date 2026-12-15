import { memo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Pin,
  Archive,
  MoreVertical,
  Trash2,
  Edit,
  FolderInput,
  Copy,
  Download,
  FileText,
  Code2,
  GitBranch,
  Sigma,
  CheckSquare,
  Square,
  FolderOpen,
} from "lucide-react";
import { Note, NoteViewMode } from "@/types";
import {
  formatSmartDate,
  truncate,
  exportAsTxt,
  exportAsMd,
  highlightTextNodes,
  stripMarkdownForPreview,
  detectNoteSignals,
  getLanguageLabel,
} from "@/utils";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/DropdownMenu";
import { useTogglePin, useToggleArchive, useCreateNote } from "@/hooks";
import { useNoteModalStore, useDeleteNoteDialogStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import toast from "react-hot-toast";

interface NoteCardProps {
  note: Note;
  onMoveToFolder?: (noteId: string) => void;
  viewMode?: NoteViewMode;
  searchQuery?: string;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (noteId: string) => void;
}

const NoteCard = memo(function NoteCard({
  note,
  onMoveToFolder,
  viewMode = "grid",
  searchQuery,
  selectable = false,
  selected = false,
  onToggleSelect,
}: NoteCardProps) {
  const location = useLocation();
  const { openEditModal } = useNoteModalStore();
  const { openDeleteDialog } = useDeleteNoteDialogStore();
  const { settings } = useSettingsStore();
  const togglePin = useTogglePin();
  const toggleArchive = useToggleArchive();
  const createNote = useCreateNote();

  const handleDuplicate = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await createNote.mutateAsync({
        title: `${note.title} (Bản sao)`,
        content: note.content,
        folderId:
          typeof note.folderId === "object"
            ? note.folderId?._id
            : note.folderId,
        tags: note.tags,
        color: note.color || undefined,
      });
    } catch {
      // Handled by mutation
    }
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(note.content || "");
      toast.success("Đã sao chép nội dung");
    } catch {
      toast.error("Không thể sao chép");
    }
  };

  const handleExportTxt = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    exportAsTxt(note);
  };

  const handleExportMd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    exportAsMd(note);
  };

  const handleTogglePin = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    togglePin.mutate(note._id);
  };

  const handleToggleArchive = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleArchive.mutate(note._id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openDeleteDialog(note);
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openEditModal(note);
  };

  const hasCustomColor = Boolean(note.color);
  const cardStyle = note.color ? { backgroundColor: note.color } : undefined;
  const isActive = location.pathname === `/notes/${note._id}`;
  const cleanPreviewText =
    stripMarkdownForPreview(note.content || "") || "Không có nội dung";
  const signals = detectNoteSignals(
    note.content || "",
    note.format,
    note.language,
  );

  const renderActionsMenu = (compact = false) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Thao tác cho ghi chú ${note.title}`}
          className={cn(
            "shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 transition-opacity",
            hasCustomColor &&
              "text-[#4a3520] hover:bg-black/10 hover:text-[#4a3520]",
          )}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleEdit}>
          <Edit className="h-4 w-4 mr-2" />
          Chỉnh sửa
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleTogglePin}>
          <Pin className="h-4 w-4 mr-2" />
          {note.isPinned ? "Bỏ ghim" : "Ghim"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleToggleArchive}>
          <Archive className="h-4 w-4 mr-2" />
          {note.isArchived ? "Bỏ lưu trữ" : "Lưu trữ"}
        </DropdownMenuItem>
        {!compact && onMoveToFolder && (
          <DropdownMenuItem
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onMoveToFolder(note._id);
            }}
          >
            <FolderInput className="h-4 w-4 mr-2" />
            Di chuyển
          </DropdownMenuItem>
        )}
        {!compact && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleDuplicate}>
              <FileText className="h-4 w-4 mr-2" />
              Nhân bản
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleCopy}>
              <Copy className="h-4 w-4 mr-2" />
              Sao chép
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportTxt}>
              <Download className="h-4 w-4 mr-2" />
              Tải TXT
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportMd}>
              <Download className="h-4 w-4 mr-2" />
              Tải Markdown
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleDelete}
          className="text-[var(--animal-error)] focus:text-[var(--animal-error)] focus:bg-[var(--animal-error)]/10"
        >
          <Trash2 className="h-4 w-4 mr-2" />
          Xóa
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  // Compact view
  if (viewMode === "compact") {
    return (
      <Link to={`/notes/${note._id}`} className="block note-card-perf">
        <div
          className={cn(
            "group flex items-center gap-3 rounded-[18px] border-[1.5px] border-[var(--animal-border)]/70 bg-card px-4 py-3 animal-card-hover",
            (isActive || selected) && "ring-2 ring-[var(--animal-primary)]",
            hasCustomColor && "border-[#4a3520]/15",
          )}
          style={cardStyle}
        >
          {selectable && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleSelect?.(note._id);
              }}
              aria-label={`Chọn ghi chú ${note.title}`}
              aria-pressed={selected}
              className="rounded-lg p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)] shrink-0"
            >
              {selected ? (
                <CheckSquare className="h-4 w-4 text-[var(--animal-primary)]" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
          )}
          {note.isPinned && (
            <Pin
              className={cn(
                "h-4 w-4 fill-current shrink-0",
                hasCustomColor
                  ? "text-[#794f27]"
                  : "text-[var(--animal-primary)]",
              )}
            />
          )}

          <h3
            className={cn(
              "font-bold text-sm flex-1 truncate",
              hasCustomColor ? "text-[#4a3520]" : "text-[var(--animal-text)]",
            )}
          >
            {highlightTextNodes(
              note.title,
              searchQuery,
              settings.highlightColor,
            )}
          </h3>

          <div className="hidden sm:flex gap-1.5 shrink-0">
            {note.tags.slice(0, 2).map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className={cn(
                  "text-xs",
                  hasCustomColor &&
                    "bg-white/65 text-[#4a3520] border-[#4a3520]/15",
                )}
              >
                {tag}
              </Badge>
            ))}
          </div>

          <span
            className={cn(
              "text-xs font-medium shrink-0",
              hasCustomColor
                ? "text-[#735b42]"
                : "text-[var(--animal-text-muted)]",
            )}
          >
            {formatSmartDate(note.updatedAt)}
          </span>

          {renderActionsMenu(true)}
        </div>
      </Link>
    );
  }

  // Comfortable List view
  if (viewMode === "comfortable") {
    const comfortablePreview =
      truncate(cleanPreviewText, 240) || "Không có nội dung";
    return (
      <Link to={`/notes/${note._id}`} className="block note-card-perf">
        <article
          className={cn(
            "group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[20px] border-[1.5px] border-[var(--animal-border)]/70 bg-card px-4 py-3.5 animal-card-hover",
            (isActive || selected) && "ring-2 ring-[var(--animal-primary)]",
            hasCustomColor && "border-[#4a3520]/15",
          )}
          style={cardStyle}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {selectable && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleSelect?.(note._id);
                }}
                aria-label={`Chọn ghi chú ${note.title}`}
                aria-pressed={selected}
                className="mt-0.5 rounded-lg p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)] shrink-0"
              >
                {selected ? (
                  <CheckSquare className="h-4 w-4 text-[var(--animal-primary)]" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
              </button>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                {note.isPinned && (
                  <Pin
                    className={cn(
                      "h-3.5 w-3.5 fill-current shrink-0",
                      hasCustomColor
                        ? "text-[#794f27]"
                        : "text-[var(--animal-primary)]",
                    )}
                  />
                )}
                <h3
                  className={cn(
                    "font-bold text-base truncate",
                    hasCustomColor
                      ? "text-[#4a3520]"
                      : "text-[var(--animal-text)]",
                  )}
                >
                  {highlightTextNodes(
                    note.title,
                    searchQuery,
                    settings.highlightColor,
                  )}
                </h3>
              </div>
              <p
                className={cn(
                  "text-xs sm:text-sm line-clamp-2 leading-relaxed",
                  hasCustomColor
                    ? "text-[#614a32]"
                    : "text-[var(--animal-text-body)]",
                )}
              >
                {highlightTextNodes(
                  comfortablePreview,
                  searchQuery,
                  settings.highlightColor,
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {note.folderId && typeof note.folderId === "object" && (
              <span
                className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white/55 dark:bg-black/15"
                style={{ color: hasCustomColor ? "#4a3520" : note.folderId.color }}
              >
                {note.folderId.name}
              </span>
            )}
            {note.tags.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                hasCustomColor
                  ? "text-[#735b42]"
                  : "text-[var(--animal-text-muted)]",
              )}
            >
              {formatSmartDate(note.updatedAt)}
            </span>
            {renderActionsMenu(false)}
          </div>
        </article>
      </Link>
    );
  }

  // Grid view (default) — Animal Island Card: NO box-shadow, rounded 20px, GPU-contained
  return (
    <Link to={`/notes/${note._id}`} className="block h-full note-card-perf">
      <article
        className={cn(
          "group relative h-full flex flex-col justify-between rounded-[20px] border-[1.5px] border-[var(--animal-border)]/70 bg-card p-3.5 sm:p-4 animal-card-hover",
          (isActive || selected) && "ring-2 ring-[var(--animal-primary)]",
          hasCustomColor && "border-[#4a3520]/15",
        )}
        style={cardStyle}
      >
        {/* Pin indicator */}
        {note.isPinned && (
          <div
            aria-label="Đã ghim"
            className="absolute -top-2 -right-2 rounded-full bg-[var(--animal-primary)] p-1.5 border-2 border-[var(--animal-bg)]"
          >
            <Pin className="h-3 w-3 text-white fill-current" />
          </div>
        )}

        <div>
          {/* Header */}
          <div className="flex items-start justify-between gap-2 mb-2">
            {selectable && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleSelect?.(note._id);
                }}
                aria-label={`Chọn ghi chú ${note.title}`}
                aria-pressed={selected}
                className="mt-0.5 rounded-lg p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)] shrink-0"
              >
                {selected ? (
                  <CheckSquare className="h-4 w-4 text-[var(--animal-primary)]" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
              </button>
            )}
            <h3
              className={cn(
                "font-bold text-base line-clamp-2 flex-1 leading-snug",
                hasCustomColor
                  ? "text-[#4a3520]"
                  : "text-[var(--animal-text)]",
              )}
            >
              {highlightTextNodes(
                note.title,
                searchQuery,
                settings.highlightColor,
              )}
            </h3>

            {renderActionsMenu(false)}
          </div>

          {/* Content preview */}
          <p
            className={cn(
              "text-sm mb-3 line-clamp-3 leading-relaxed",
              hasCustomColor
                ? "text-[#614a32]"
                : "text-[var(--animal-text-body)]",
            )}
          >
            {highlightTextNodes(
              truncate(cleanPreviewText, 150),
              searchQuery,
              settings.highlightColor,
            )}
          </p>

          {(note.format === "code" ||
            signals.hasMermaid ||
            signals.hasMath ||
            signals.checklistTotal > 0 ||
            signals.hasCodeBlock) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
              {note.format === "code" ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                    hasCustomColor
                      ? "bg-white/70 text-[#4a3520]"
                      : "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]",
                  )}
                >
                  <Code2 className="h-3 w-3" />
                  {getLanguageLabel(note.language)}
                </span>
              ) : (
                signals.hasCodeBlock && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                      hasCustomColor
                        ? "bg-white/65 text-[#4a3520]"
                        : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)]",
                    )}
                  >
                    <Code2 className="h-3 w-3" />
                    Code
                  </span>
                )
              )}

              {signals.hasMermaid && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                    hasCustomColor
                      ? "bg-white/65 text-[#4a3520]"
                      : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)]",
                  )}
                >
                  <GitBranch className="h-3 w-3" />
                  Sơ đồ
                </span>
              )}

              {signals.hasMath && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                    hasCustomColor
                      ? "bg-white/65 text-[#4a3520]"
                      : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)]",
                  )}
                >
                  <Sigma className="h-3 w-3" />
                  Công thức
                </span>
              )}

              {signals.checklistTotal > 0 && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                    hasCustomColor
                      ? "bg-white/65 text-[#4a3520]"
                      : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)]",
                  )}
                >
                  <CheckSquare className="h-3 w-3" />
                  {signals.checklistDone}/{signals.checklistTotal}
                </span>
              )}
            </div>
          )}
        </div>

        <div>
          {/* Footer */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 min-w-0">
              {note.tags.slice(0, 3).map((tag, tagIdx) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className={cn(
                    "text-xs max-w-[100px] sm:max-w-[110px] truncate",
                    tagIdx === 2 && "hidden sm:inline-flex",
                    hasCustomColor &&
                      "bg-white/65 text-[#4a3520] border-[#4a3520]/15",
                  )}
                >
                  {tag}
                </Badge>
              ))}
              {note.tags.length > 2 && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs sm:hidden tabular-nums",
                    hasCustomColor && "border-[#4a3520]/30 text-[#4a3520]",
                  )}
                >
                  +{note.tags.length - 2}
                </Badge>
              )}
              {note.tags.length > 3 && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs hidden sm:inline-flex tabular-nums",
                    hasCustomColor && "border-[#4a3520]/30 text-[#4a3520]",
                  )}
                >
                  +{note.tags.length - 3}
                </Badge>
              )}
            </div>

            <span
              className={cn(
                "text-xs font-medium shrink-0",
                hasCustomColor
                  ? "text-[#735b42]"
                  : "text-[var(--animal-text-muted)]",
              )}
            >
              {formatSmartDate(note.updatedAt)}
            </span>
          </div>

          {/* Folder badge */}
          {note.folderId && typeof note.folderId === "object" && (
            <div
              className={cn(
                "mt-2.5 pt-2 border-t",
                hasCustomColor
                  ? "border-[#4a3520]/15"
                  : "border-[var(--animal-border-subtle)]",
              )}
            >
              <span
                className="inline-flex items-center gap-1 text-xs font-semibold"
                style={{
                  color: hasCustomColor ? "#4a3520" : note.folderId.color,
                }}
              >
                <FolderOpen
                  className="h-3 w-3 shrink-0"
                  style={{
                    color: hasCustomColor ? "#4a3520" : note.folderId.color,
                  }}
                />
                <span className="truncate">{note.folderId.name}</span>
              </span>
            </div>
          )}
        </div>
      </article>
    </Link>
  );
});

export default NoteCard;
