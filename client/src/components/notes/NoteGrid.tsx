import { Note, NoteViewMode } from "@/types";
import NoteCard from "./NoteCard";
import NoteTableView from "./NoteTableView";
import { EmptyState, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useNoteModalStore } from "@/store";

interface NoteGridProps {
  notes: Note[];
  isLoading?: boolean;
  emptyMessage?: string;
  onMoveToFolder?: (noteId: string) => void;
  viewMode?: NoteViewMode;
  searchQuery?: string;
  selectable?: boolean;
  selectedIds?: string[];
  onToggleSelect?: (noteId: string) => void;
}

export default function NoteGrid({
  notes,
  isLoading,
  emptyMessage = "Chưa có ghi chú nào",
  onMoveToFolder,
  viewMode = "grid",
  searchQuery,
  selectable = false,
  selectedIds = [],
  onToggleSelect,
}: NoteGridProps) {
  const { openCreateModal } = useNoteModalStore();

  const gridClass =
    viewMode === "compact" || viewMode === "comfortable"
      ? "flex flex-col gap-2.5"
      : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4";

  if (isLoading) {
    return (
      <div className={gridClass}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton
            key={i}
            variant="card"
            className={cn(
              viewMode === "compact"
                ? "h-14"
                : viewMode === "comfortable"
                  ? "h-24"
                  : "h-44",
            )}
          />
        ))}
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={searchQuery ? "search" : "file"}
        title={emptyMessage}
        description="Tạo ghi chú mới để bắt đầu lưu giữ ý tưởng của bạn."
        action={
          searchQuery
            ? undefined
            : {
                label: "Tạo ghi chú mới",
                onClick: () => openCreateModal(),
              }
        }
      />
    );
  }

  if (viewMode === "table") {
    return (
      <NoteTableView
        notes={notes}
        searchQuery={searchQuery}
        selectable={selectable}
        selectedIds={selectedIds}
        onToggleSelect={onToggleSelect}
      />
    );
  }

  const pinnedNotes = notes.filter((n) => n.isPinned);
  const unpinnedNotes = notes.filter((n) => !n.isPinned);

  return (
    <div className="space-y-8">
      {/* Pinned notes */}
      {pinnedNotes.length > 0 && (
        <section>
          <h2 className="text-xs font-bold text-[var(--animal-text-muted)] mb-3.5 flex items-center gap-2">
            <span>Đã ghim</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] text-xs font-bold tabular-nums">
              {pinnedNotes.length}
            </span>
          </h2>
          <div className={gridClass}>
            {pinnedNotes.map((note) => (
              <NoteCard
                key={note._id}
                note={note}
                onMoveToFolder={onMoveToFolder}
                viewMode={viewMode}
                searchQuery={searchQuery}
                selectable={selectable}
                selected={selectedIds.includes(note._id)}
                onToggleSelect={onToggleSelect}
              />
            ))}
          </div>
        </section>
      )}

      {/* Other notes */}
      {unpinnedNotes.length > 0 && (
        <section>
          {pinnedNotes.length > 0 && (
            <h2 className="text-xs font-bold text-[var(--animal-text-muted)] mb-3.5">
              Khác
            </h2>
          )}
          <div className={gridClass}>
            {unpinnedNotes.map((note) => (
              <NoteCard
                key={note._id}
                note={note}
                onMoveToFolder={onMoveToFolder}
                viewMode={viewMode}
                searchQuery={searchQuery}
                selectable={selectable}
                selected={selectedIds.includes(note._id)}
                onToggleSelect={onToggleSelect}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
