import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Pin,
  Archive,
  Trash2,
  Edit,
  FolderOpen,
  Tag,
  Clock,
  Calendar,
  Sparkles,
  Download,
  MoreHorizontal,
  Copy,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useNote,
  useTogglePin,
  useToggleArchive,
  useDeleteNote,
  useI18n,
  NOTES_QUERY_KEY,
} from "@/hooks";
import { useNoteModalStore, useSettingsStore } from "@/store";
import { Button, Badge, LoadingScreen, EmptyState } from "@/components/ui";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/DropdownMenu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/AlertDialog";
import {
  formatSmartDate,
  linkifyText,
  exportAsTxt,
  exportAsMd,
} from "@/utils";
import { aiApi } from "@/api/ai";
import { cn } from "@/lib/utils";

export default function NoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: note, isLoading, error } = useNote(id || "");
  const { openEditModal } = useNoteModalStore();
  const { settings } = useSettingsStore();
  const togglePin = useTogglePin();
  const toggleArchive = useToggleArchive();
  const deleteNote = useDeleteNote();
  const { t } = useI18n();

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);

  if (isLoading) {
    return <LoadingScreen text={t("common.loading")} />;
  }

  if (error || !note) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="alert"
          title={t("note.not_found")}
          description={t("note.not_found_desc")}
          action={{
            label: t("note.back_to_list"),
            onClick: () => navigate("/notes"),
          }}
        />
      </div>
    );
  }

  const handleSummarize = async () => {
    if (isSummarizing || note.isAiProcessed) return;
    try {
      setIsSummarizing(true);
      const res: any = await aiApi.summarizeNote(note._id);
      if (res?.success) {
        toast.success("Đã tóm tắt ghi chú bằng AI!");
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: [...NOTES_QUERY_KEY, note._id],
          }),
          queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY }),
        ]);
      }
    } catch (err: any) {
      toast.error(err?.message || "Không thể tóm tắt ghi chú");
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(note.content || "");
      toast.success("Đã sao chép nội dung");
    } catch {
      toast.error("Không thể sao chép");
    }
  };

  const confirmDelete = () => {
    deleteNote.mutate(note._id, {
      onSuccess: () => navigate("/notes"),
    });
    setShowDeleteDialog(false);
  };

  const hasCustomColor = Boolean(note.color);

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-animal-fade-up">
      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa ghi chú?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn chuyển "{note.title}" vào thùng rác?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="mb-4 gap-1.5 -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("common.back")}
        </Button>

        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2.5">
              {note.isPinned && (
                <div
                  aria-label="Đã ghim"
                  className="p-1.5 rounded-full bg-[var(--animal-primary)] mt-1 shrink-0"
                >
                  <Pin className="h-4 w-4 text-white fill-current" />
                </div>
              )}
              <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)] break-words">
                {note.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs sm:text-sm text-[var(--animal-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {t("note.created_at")} {formatSmartDate(note.createdAt)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {t("note.updated_at")} {formatSmartDate(note.updatedAt)}
              </span>
            </div>
          </div>

          {/* Primary Actions + Overflow Menu */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {settings.aiEnabled && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSummarize}
                disabled={isSummarizing || note.isAiProcessed}
                className="gap-1.5"
              >
                <Sparkles className="h-4 w-4 text-[var(--animal-primary)]" />
                {isSummarizing
                  ? t("note.ai_summarizing")
                  : t("note.ai_summarize")}
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => openEditModal(note)}
              className="gap-1.5"
            >
              <Edit className="h-4 w-4" />
              {t("note.edit")}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Thêm thao tác ghi chú"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => togglePin.mutate(note._id)}>
                  <Pin className="h-4 w-4 mr-2" />
                  {note.isPinned ? t("note.unpin") : t("note.pin")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => toggleArchive.mutate(note._id)}
                >
                  <Archive className="h-4 w-4 mr-2" />
                  {note.isArchived ? t("note.unarchive") : t("note.archive")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleCopyContent}>
                  <Copy className="h-4 w-4 mr-2" />
                  Sao chép nội dung
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportAsTxt(note)}>
                  <Download className="h-4 w-4 mr-2" />
                  Tải TXT
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportAsMd(note)}>
                  <Download className="h-4 w-4 mr-2" />
                  Tải Markdown
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-[var(--animal-error)] focus:text-[var(--animal-error)] focus:bg-[var(--animal-error)]/10"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t("note.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Tags & Folder */}
      {(note.folderId || note.tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {note.folderId && typeof note.folderId === "object" && (
            <Link to={`/folder/${note.folderId._id}`}>
              <Badge
                variant="outline"
                className="gap-1.5 py-1 hover:bg-[var(--animal-bg-secondary)]"
                style={{
                  borderColor: note.folderId.color,
                  color: note.folderId.color,
                }}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {note.folderId.name}
              </Badge>
            </Link>
          )}
          {note.tags.map((tag) => (
            <Link key={tag} to={`/tag/${encodeURIComponent(tag)}`}>
              <Badge
                variant="secondary"
                className="gap-1 hover:border-[var(--animal-border-hover)]"
              >
                <Tag className="h-3 w-3" />
                {tag}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      {/* AI Summary */}
      {note.summary && (
        <div className="rounded-[20px] border-[1.5px] border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-2 font-bold text-sm text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]">
            <Sparkles className="h-4 w-4" />
            {t("note.ai_summary")}
          </div>
          <p className="text-sm text-[var(--animal-text-body)] whitespace-pre-wrap leading-relaxed">
            {note.summary}
          </p>
        </div>
      )}

      {/* Content */}
      <article
        className={cn(
          "rounded-[24px] border-[1.5px] border-[var(--animal-border)]/70 bg-card p-5 sm:p-8 min-h-[300px] note-content",
          hasCustomColor && "border-[#4a3520]/15",
        )}
        style={note.color ? { backgroundColor: note.color } : undefined}
      >
        {note.content ? (
          <pre
            className={cn(
              "whitespace-pre-wrap font-sans text-sm sm:text-base leading-relaxed bg-transparent p-0 overflow-visible break-words",
              hasCustomColor
                ? "text-[#4a3520]"
                : "text-[var(--animal-text-body)]",
            )}
          >
            {linkifyText(note.content)}
          </pre>
        ) : (
          <p
            className={cn(
              "italic text-sm",
              hasCustomColor
                ? "text-[#735b42]"
                : "text-[var(--animal-text-muted)]",
            )}
          >
            {t("note.no_content")}
          </p>
        )}
      </article>
    </div>
  );
}
