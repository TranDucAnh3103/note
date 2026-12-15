import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Trash2,
  RotateCcw,
  Redo2,
  Undo2,
  Eye,
  AlertTriangle,
  Clock,
  CheckSquare,
  Square,
  FolderOpen,
  Code2,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useNotes,
  useNoteStats,
  useRestoreNote,
  useBulkRestoreNotes,
  usePermanentDeleteNote,
  usePermanentDeleteBulk,
  useEmptyTrash,
  useUndoPermanentDelete,
  useBulkDeleteNotes,
  useI18n,
} from "@/hooks";
import { useSearchStore } from "@/store";
import type { Note, TrashNoteSnapshot } from "@/types";
import {
  Button,
  Badge,
  Card,
  DonutMenu,
  EmptyState,
  Pagination,
  Skeleton,
  type DonutMenuItem,
} from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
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
import { NoteRenderer } from "@/components/notes";
import { formatSmartDate, stripMarkdownForPreview, truncate } from "@/utils";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;
const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

type TrashHistoryEntry =
  | {
      id: string;
      type: "permanent-delete";
      notes: TrashNoteSnapshot[];
      label: string;
    }
  | {
      id: string;
      type: "restore";
      noteIds: string[];
      label: string;
    };

const getRemainingDays = (deletedAt?: string | null): number => {
  if (!deletedAt) return RETENTION_DAYS;
  const deletedMs = Date.parse(deletedAt);
  if (Number.isNaN(deletedMs)) return RETENTION_DAYS;
  const expiresAt = deletedMs + RETENTION_DAYS * DAY_MS;
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / DAY_MS));
};

const toSnapshot = (note: Note): TrashNoteSnapshot => ({
  _id: note._id,
  title: note.title,
  content: note.content,
  format: note.format,
  language: note.language,
  folderId:
    note.folderId && typeof note.folderId === "object"
      ? note.folderId._id
      : note.folderId,
  tags: note.tags,
  isPinned: note.isPinned,
  isArchived: note.isArchived,
  color: note.color,
  order: note.order,
  summary: note.summary,
  isAiProcessed: note.isAiProcessed,
  deletedAt: note.deletedAt,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt,
});

export default function TrashPage() {
  const { searchQuery } = useSearchStore();
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewNote, setPreviewNote] = useState<Note | null>(null);
  const [confirmPermanentNote, setConfirmPermanentNote] = useState<Note | null>(
    null,
  );
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  const [undoStack, setUndoStack] = useState<TrashHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<TrashHistoryEntry[]>([]);
  const [isHistoryBusy, setIsHistoryBusy] = useState(false);

  const undoStackRef = useRef(undoStack);
  const redoStackRef = useRef(redoStack);
  undoStackRef.current = undoStack;
  redoStackRef.current = redoStack;

  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [searchQuery]);

  const { data: notesData, isLoading } = useNotes({
    isDeleted: true,
    search: searchQuery || undefined,
    sort: "deletedAt",
    order: "desc",
    page,
    limit: PAGE_SIZE,
  });
  const { data: statsData } = useNoteStats();

  const restoreNote = useRestoreNote();
  const bulkRestoreNotes = useBulkRestoreNotes();
  const permanentDeleteNote = usePermanentDeleteNote();
  const permanentDeleteBulk = usePermanentDeleteBulk();
  const emptyTrash = useEmptyTrash();
  const undoPermanentDelete = useUndoPermanentDelete();
  const bulkMoveToTrash = useBulkDeleteNotes();

  const notes = useMemo(() => notesData?.notes || [], [notesData?.notes]);
  const total = notesData?.pagination.total || 0;
  const retentionDays = statsData?.trashRetentionDays || RETENTION_DAYS;

  // Keep selectedIds pruned to visible notes
  useEffect(() => {
    const visibleSet = new Set(notes.map((n) => n._id));
    setSelectedIds((prev) => prev.filter((id) => visibleSet.has(id)));
  }, [notes]);

  const allVisibleSelected =
    notes.length > 0 && notes.every((n) => selectedIds.includes(n._id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(notes.map((n) => n._id));
    }
  };

  const pushHistoryEntry = useCallback((entry: TrashHistoryEntry) => {
    setUndoStack((prev) => [...prev.slice(-19), entry]);
    setRedoStack([]);
  }, []);

  const executeUndoEntry = useCallback(
    async (entry: TrashHistoryEntry) => {
      if (isHistoryBusy) return;
      setIsHistoryBusy(true);
      try {
        if (entry.type === "permanent-delete") {
          const res = await undoPermanentDelete.mutateAsync(entry.notes);
          setUndoStack((prev) => prev.filter((item) => item.id !== entry.id));
          setRedoStack((prev) => [...prev.slice(-19), entry]);
          toast.success(`Đã hoàn tác: khôi phục ${res.restoredCount} ghi chú về thùng rác`);
        } else {
          await bulkMoveToTrash.mutateAsync(entry.noteIds);
          setUndoStack((prev) => prev.filter((item) => item.id !== entry.id));
          setRedoStack((prev) => [...prev.slice(-19), entry]);
          toast.success(`Đã hoàn tác: đưa ${entry.noteIds.length} ghi chú trở lại thùng rác`);
        }
      } finally {
        setIsHistoryBusy(false);
      }
    },
    [isHistoryBusy, undoPermanentDelete, bulkMoveToTrash],
  );

  const handleUndo = useCallback(async () => {
    const top = undoStackRef.current[undoStackRef.current.length - 1];
    if (!top) return;
    await executeUndoEntry(top);
  }, [executeUndoEntry]);

  const handleRedo = useCallback(async () => {
    if (isHistoryBusy) return;
    const top = redoStackRef.current[redoStackRef.current.length - 1];
    if (!top) return;

    setIsHistoryBusy(true);
    try {
      if (top.type === "permanent-delete") {
        const ids = top.notes.map((n) => n._id).filter(Boolean);
        const res = await permanentDeleteBulk.mutateAsync(ids);
        const refreshedEntry: TrashHistoryEntry = {
          ...top,
          notes: res.deletedNotes?.length ? res.deletedNotes : top.notes,
        };
        setRedoStack((prev) => prev.slice(0, -1));
        setUndoStack((prev) => [...prev.slice(-19), refreshedEntry]);
        toast.success(`Đã làm lại: xóa vĩnh viễn ${res.deletedCount} ghi chú`);
      } else {
        const res = await bulkRestoreNotes.mutateAsync(top.noteIds);
        setRedoStack((prev) => prev.slice(0, -1));
        setUndoStack((prev) => [...prev.slice(-19), top]);
        toast.success(`Đã làm lại: khôi phục ${res.restoredCount} ghi chú`);
      }
    } finally {
      setIsHistoryBusy(false);
    }
  }, [isHistoryBusy, permanentDeleteBulk, bulkRestoreNotes]);

  const showUndoToast = useCallback(
    (message: string, entry: TrashHistoryEntry) => {
      toast.custom(
        (toastInstance) => (
          <div className="flex items-center gap-3 rounded-[18px] border-[1.5px] border-[var(--animal-border)] bg-[var(--animal-bg-content)] px-4 py-2.5 text-sm font-semibold text-[var(--animal-text)] shadow-[var(--animal-shadow-base)]">
            <span>{message}</span>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(toastInstance.id);
                const exists = undoStackRef.current.some(
                  (item) => item.id === entry.id,
                );
                if (exists) {
                  executeUndoEntry(entry);
                }
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--animal-primary)] px-3 py-1 text-xs font-bold text-white hover:bg-[var(--animal-primary-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Hoàn tác
            </button>
          </div>
        ),
        { duration: 7500 },
      );
    },
    [executeUndoEntry],
  );

  // Keyboard Ctrl+Z / Ctrl+Y inside Trash page (when not typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleRestoreSingle = async (note: Note) => {
    await restoreNote.mutateAsync(note._id);
    const entry: TrashHistoryEntry = {
      id: `${Date.now()}-restore-${note._id}`,
      type: "restore",
      noteIds: [note._id],
      label: `Khôi phục "${note.title}"`,
    };
    pushHistoryEntry(entry);
    showUndoToast(`Đã khôi phục "${note.title}"`, entry);
  };

  const handleBulkRestore = async () => {
    if (selectedIds.length === 0) return;
    const targetIds = [...selectedIds];
    const res = await bulkRestoreNotes.mutateAsync(targetIds);
    setSelectedIds([]);
    const entry: TrashHistoryEntry = {
      id: `${Date.now()}-bulk-restore`,
      type: "restore",
      noteIds: targetIds,
      label: `Khôi phục ${res.restoredCount} ghi chú`,
    };
    pushHistoryEntry(entry);
    showUndoToast(`Đã khôi phục ${res.restoredCount} ghi chú`, entry);
  };

  const handlePermanentDeleteSingle = async () => {
    if (!confirmPermanentNote) return;
    const target = confirmPermanentNote;
    setConfirmPermanentNote(null);

    const res = await permanentDeleteNote.mutateAsync(target._id);
    const snapshots = res.deletedNotes?.length
      ? res.deletedNotes
      : [toSnapshot(target)];
    const entry: TrashHistoryEntry = {
      id: `${Date.now()}-perm-${target._id}`,
      type: "permanent-delete",
      notes: snapshots,
      label: `Xóa vĩnh viễn "${target.title}"`,
    };
    pushHistoryEntry(entry);
    showUndoToast(`Đã xóa vĩnh viễn "${target.title}"`, entry);
  };

  const handleBulkPermanentDelete = async () => {
    if (selectedIds.length === 0) return;
    const targetIds = [...selectedIds];
    setShowBulkDeleteConfirm(false);

    const res = await permanentDeleteBulk.mutateAsync(targetIds);
    setSelectedIds([]);
    if (res.deletedCount > 0) {
      const entry: TrashHistoryEntry = {
        id: `${Date.now()}-perm-bulk`,
        type: "permanent-delete",
        notes: res.deletedNotes,
        label: `Xóa vĩnh viễn ${res.deletedCount} ghi chú`,
      };
      pushHistoryEntry(entry);
      showUndoToast(`Đã xóa vĩnh viễn ${res.deletedCount} ghi chú`, entry);
    }
  };

  const handleEmptyTrashConfirm = async () => {
    setShowEmptyConfirm(false);
    const res = await emptyTrash.mutateAsync();
    setSelectedIds([]);
    if (res.deletedCount > 0) {
      const entry: TrashHistoryEntry = {
        id: `${Date.now()}-empty-trash`,
        type: "permanent-delete",
        notes: res.deletedNotes,
        label: `Dọn sạch ${res.deletedCount} ghi chú`,
      };
      pushHistoryEntry(entry);
      showUndoToast(
        `Đã dọn sạch ${res.deletedCount} ghi chú khỏi thùng rác`,
        entry,
      );
    } else {
      toast.success(t("settings.trash_empty"));
    }
  };

  const trashDonutItems: DonutMenuItem[] = [
    {
      id: "undo",
      label: `${t("trash.undo")} (${undoStack.length})`,
      shortLabel: t("trash.undo"),
      icon: Undo2,
      disabled: undoStack.length === 0 || isHistoryBusy,
      onSelect: handleUndo,
    },
    {
      id: "redo",
      label: `${t("trash.redo")} (${redoStack.length})`,
      shortLabel: t("trash.redo"),
      icon: Redo2,
      disabled: redoStack.length === 0 || isHistoryBusy,
      onSelect: handleRedo,
    },
    {
      id: "select-all",
      label: allVisibleSelected ? "Bỏ chọn trang" : "Chọn trang này",
      shortLabel: allVisibleSelected ? "Bỏ chọn" : "Chọn trang",
      icon: CheckSquare,
      disabled: notes.length === 0,
      onSelect: toggleSelectAll,
    },
    {
      id: "empty-trash",
      label: t("settings.empty_trash"),
      shortLabel: "Dọn sạch",
      icon: Trash2,
      destructive: true,
      disabled: total === 0 || emptyTrash.isPending,
      onSelect: () => setShowEmptyConfirm(true),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto animate-animal-fade-in motion-reduce:animate-none">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="p-2 sm:p-2.5 rounded-[16px] bg-[var(--animal-error)]/15 shrink-0">
            <Trash2 className="h-5 w-5 sm:h-6 sm:w-6 text-[var(--animal-error)]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[var(--animal-text)] truncate">
              {t("trash.title")}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[var(--animal-text-muted)] tabular-nums">
              {total} {t("notes.count")} • {retentionDays} ngày tự xóa
            </p>
          </div>
        </div>

        {/* Mobile: compact Donut menu */}
        <div className="sm:hidden shrink-0">
          <DonutMenu
            items={trashDonutItems}
            title="Thùng rác"
            triggerIcon={SlidersHorizontal}
            triggerLabel="Thao tác"
            ariaLabel="Thao tác thùng rác (hoàn tác, làm lại, chọn tất cả, dọn sạch)"
            triggerVariant="outline"
            triggerSize="sm"
            triggerClassName="px-2.5"
          />
        </div>

        {/* Desktop: Undo / Redo / Empty Trash Controls */}
        <div className="hidden sm:flex flex-nowrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleUndo}
            disabled={undoStack.length === 0 || isHistoryBusy}
            title="Hoàn tác (Ctrl+Z)"
            className="gap-1.5"
          >
            <Undo2 className="h-4 w-4" />
            <span>{t("trash.undo")}</span>
            {undoStack.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--animal-bg-secondary)] text-[11px] font-bold tabular-nums">
                {undoStack.length}
              </span>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRedo}
            disabled={redoStack.length === 0 || isHistoryBusy}
            title="Làm lại (Ctrl+Y)"
            className="gap-1.5"
          >
            <Redo2 className="h-4 w-4" />
            <span>{t("trash.redo")}</span>
            {redoStack.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--animal-bg-secondary)] text-[11px] font-bold tabular-nums">
                {redoStack.length}
              </span>
            )}
          </Button>

          {total > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowEmptyConfirm(true)}
              disabled={emptyTrash.isPending}
              className="gap-1.5"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t("settings.empty_trash")}</span>
            </Button>
          )}
        </div>
      </div>

      {/* 30-day policy & Bulk selection bar */}
      <div className="rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--animal-text-body)]">
          <Clock className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
          <span>{t("trash.retention_notice")}</span>
        </div>

        {notes.length > 0 && (
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSelectAll}
              className="gap-1.5 h-8 whitespace-nowrap px-2.5"
            >
              {allVisibleSelected ? (
                <CheckSquare className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
              ) : (
                <Square className="h-4 w-4 shrink-0" />
              )}
              <span>
                {allVisibleSelected ? "Bỏ chọn" : "Chọn trang"}
              </span>
            </Button>

            {selectedIds.length > 0 && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleBulkRestore}
                  disabled={bulkRestoreNotes.isPending}
                  className="gap-1.5 h-8 whitespace-nowrap px-2.5"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Khôi phục ({selectedIds.length})
                  </span>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowBulkDeleteConfirm(true)}
                  disabled={permanentDeleteBulk.isPending}
                  className="gap-1.5 h-8 whitespace-nowrap px-2.5"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Xóa ({selectedIds.length})
                  </span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Trashed notes list */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} variant="card" className="h-48" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon="file"
          title={
            searchQuery
              ? `Không tìm thấy ghi chú phù hợp với "${searchQuery}" trong thùng rác`
              : t("trash.empty")
          }
          description={t("trash.empty_desc")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map((note) => {
            const isSelected = selectedIds.includes(note._id);
            const daysLeft = getRemainingDays(note.deletedAt);
            const isExpiringSoon = daysLeft <= 3;
            const cleanPreview = truncate(
              stripMarkdownForPreview(note.content || "") ||
                "Không có nội dung",
              140,
            );

            return (
              <Card
                key={note._id}
                className={cn(
                  "p-4 flex flex-col justify-between gap-3 transition-colors",
                  isSelected && "ring-2 ring-[var(--animal-primary)]",
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSelectOne(note._id)}
                      aria-label={`Chọn ghi chú ${note.title}`}
                      aria-pressed={isSelected}
                      className="mt-0.5 rounded-lg p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-[var(--animal-primary)]" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>

                    <h2 className="flex-1 min-w-0 font-bold text-base text-[var(--animal-text)] line-clamp-2 leading-snug">
                      {note.title}
                    </h2>

                    <Badge
                      variant={isExpiringSoon ? "destructive" : "secondary"}
                      className="shrink-0 text-[11px] tabular-nums"
                    >
                      {daysLeft === 0
                        ? t("trash.expiring_soon")
                        : `Còn ${daysLeft} ngày`}
                    </Badge>
                  </div>

                  <p className="text-sm text-[var(--animal-text-body)] line-clamp-3 leading-relaxed">
                    {cleanPreview}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--animal-text-muted)]">
                    <Badge variant="outline" className="gap-1 text-[11px]">
                      {note.format === "code" ? (
                        <Code2 className="h-3 w-3" />
                      ) : (
                        <FileText className="h-3 w-3" />
                      )}
                      {note.format === "code"
                        ? note.language || "Code"
                        : note.format === "plain"
                          ? "Văn bản"
                          : "Markdown"}
                    </Badge>

                    {note.folderId && typeof note.folderId === "object" && (
                      <Badge variant="outline" className="gap-1 text-[11px]">
                        <FolderOpen className="h-3 w-3" />
                        {note.folderId.name}
                      </Badge>
                    )}

                    {note.deletedAt && (
                      <span className="ml-auto text-[11px]">
                        Xóa {formatSmartDate(note.deletedAt)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card actions */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--animal-border-subtle)]">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewNote(note)}
                    className="gap-1 h-8 px-2.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t("trash.preview")}</span>
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRestoreSingle(note)}
                      disabled={restoreNote.isPending}
                      className="gap-1 h-8 px-2.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t("trash.restore")}</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Xóa vĩnh viễn ${note.title}`}
                      onClick={() => setConfirmPermanentNote(note)}
                      className="h-8 w-8 text-[var(--animal-error)] hover:bg-[var(--animal-error)]/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Pagination
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={(nextPage) => setPage(nextPage)}
      />

      {/* Quick Preview Modal */}
      <Dialog
        open={Boolean(previewNote)}
        onOpenChange={(open) => {
          if (!open) setPreviewNote(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-1rem)] max-w-3xl max-h-[88dvh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="truncate pr-6">
              {previewNote?.title}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto overscroll-contain rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-content)] p-4 sm:p-6">
            {previewNote?.content ? (
              <NoteRenderer
                content={previewNote.content}
                format={previewNote.format}
                language={previewNote.language}
              />
            ) : (
              <p className="text-sm italic text-[var(--animal-text-muted)]">
                {t("note.no_content")}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPreviewNote(null)}>
              Đóng
            </Button>
            {previewNote && (
              <Button
                onClick={async () => {
                  const target = previewNote;
                  setPreviewNote(null);
                  await handleRestoreSingle(target);
                }}
                className="gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                {t("trash.restore")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm single permanent delete */}
      <AlertDialog
        open={Boolean(confirmPermanentNote)}
        onOpenChange={(open) => {
          if (!open) setConfirmPermanentNote(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[var(--animal-error)]" />
              Xóa vĩnh viễn ghi chú?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Ghi chú "{confirmPermanentNote?.title}" sẽ bị xóa khỏi thùng rác.
              Bạn vẫn có thể bấm Hoàn tác ngay trong phiên làm việc hiện tại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePermanentDeleteSingle}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("trash.delete_forever")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm bulk permanent delete */}
      <AlertDialog
        open={showBulkDeleteConfirm}
        onOpenChange={setShowBulkDeleteConfirm}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Xóa vĩnh viễn {selectedIds.length} ghi chú?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Các ghi chú đã chọn sẽ bị xóa khỏi thùng rác. Bạn có thể Hoàn tác
              bằng nút Hoàn tác hoặc Ctrl+Z trong phiên làm việc này.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkPermanentDelete}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("trash.delete_forever")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm empty trash */}
      <AlertDialog open={showEmptyConfirm} onOpenChange={setShowEmptyConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dọn sạch toàn bộ thùng rác?</AlertDialogTitle>
            <AlertDialogDescription>
              Tất cả {total} ghi chú trong thùng rác sẽ bị xóa. Bạn có thể bấm
              Hoàn tác ngay sau đó nếu xóa nhầm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEmptyTrashConfirm}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("settings.empty_trash")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
