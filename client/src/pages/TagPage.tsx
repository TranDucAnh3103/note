import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Tag, Trash2, Edit, AlertTriangle, CheckSquare, SlidersHorizontal } from "lucide-react";
import {
  useNotes,
  useTags,
  useDeleteTag,
  useRenameTag,
  useI18n,
} from "@/hooks";
import { useSearchStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import {
  NoteGrid,
  ViewModeSwitcher,
  SortDonutMenu,
  BulkActionBar,
} from "@/components/notes";
import { Button, DonutMenu, Input, Label, Pagination, type DonutMenuItem } from "@/components/ui";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";

const PAGE_SIZE = 24;

export default function TagPage() {
  const { tag: rawTag } = useParams<{ tag: string }>();
  const tag = rawTag ? decodeURIComponent(rawTag) : "";
  const navigate = useNavigate();
  const { searchQuery, selectedSort } = useSearchStore();
  const { data: allTags } = useTags();
  const deleteTag = useDeleteTag();
  const renameTag = useRenameTag();
  const { settings, updateSettings } = useSettingsStore();
  const { t } = useI18n();

  const [page, setPage] = useState(1);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [newTagName, setNewTagName] = useState(tag);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setPage(1);
    setNewTagName(tag);
    setSelectedIds([]);
  }, [tag, searchQuery, selectedSort.value, selectedSort.order]);

  const { data: notesData, isLoading } = useNotes({
    tag,
    search: searchQuery || undefined,
    sort: selectedSort.value,
    order: selectedSort.order,
    page,
    limit: PAGE_SIZE,
  });

  const notes = notesData?.notes || [];
  const total = notesData?.pagination.total || 0;

  const handleDeleteTag = async () => {
    if (!tag) return;
    try {
      await deleteTag.mutateAsync(tag);
      navigate("/notes");
    } catch {
      // Handled by mutation
    }
  };

  const handleRenameTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!tag || !trimmed || trimmed === tag) return;

    try {
      await renameTag.mutateAsync({ oldTag: tag, newTag: trimmed });
      setShowRenameDialog(false);
      navigate(`/tag/${encodeURIComponent(trimmed.toLowerCase())}`);
    } catch {
      // Handled by mutation
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page header */}
      <div className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-nowrap items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="p-2 sm:p-2.5 rounded-[16px] bg-[var(--animal-primary-bg)] shrink-0">
            <Tag className="h-5 w-5 sm:h-6 sm:w-6 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[var(--animal-text)] truncate">
              #{tag}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[var(--animal-text-muted)] truncate tabular-nums">
              {total} {t("notes.count")}
            </p>
          </div>
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
          <ViewModeSwitcher
            value={settings.viewMode}
            onChange={(mode) => updateSettings({ viewMode: mode })}
          />
          <SortDonutMenu />
          <DonutMenu
            items={
              [
                {
                  id: "select-many",
                  label: selectionMode ? "Tắt chọn nhiều" : "Chọn nhiều ghi chú",
                  shortLabel: selectionMode ? "Tắt chọn" : "Chọn nhiều",
                  icon: CheckSquare,
                  active: selectionMode,
                  onSelect: () => {
                    setSelectionMode((prev) => !prev);
                    setSelectedIds([]);
                  },
                },
                {
                  id: "rename-tag",
                  label: "Đổi tên thẻ",
                  shortLabel: "Đổi tên",
                  icon: Edit,
                  onSelect: () => {
                    setNewTagName(tag);
                    setShowRenameDialog(true);
                  },
                },
                {
                  id: "delete-tag",
                  label: "Xóa thẻ",
                  shortLabel: "Xóa thẻ",
                  icon: Trash2,
                  destructive: true,
                  onSelect: () => setShowDeleteDialog(true),
                },
              ] satisfies DonutMenuItem[]
            }
            title="Thao tác thẻ"
            triggerIcon={SlidersHorizontal}
            triggerLabel="Thao tác"
            ariaLabel="Mở vòng thao tác thẻ (chọn nhiều, đổi tên, xóa)"
            triggerVariant={selectionMode ? "default" : "outline"}
            triggerSize="sm"
            triggerClassName="px-2.5 sm:px-3"
          />
        </div>
      </div>

      {/* Notes grid */}
      <NoteGrid
        notes={notes}
        isLoading={isLoading}
        viewMode={settings.viewMode}
        searchQuery={searchQuery}
        selectable={selectionMode}
        selectedIds={selectedIds}
        onToggleSelect={(id) =>
          setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
          )
        }
        emptyMessage={`Không có ghi chú nào với thẻ #${tag}`}
      />

      <Pagination
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={(nextPage) => setPage(nextPage)}
      />

      <BulkActionBar
        selectedIds={selectedIds}
        allVisibleIds={notes.map((n) => n.id)}
        onSelectAll={() => setSelectedIds(notes.map((n) => n.id))}
        onClearSelection={() => {
          setSelectedIds([]);
          setSelectionMode(false);
        }}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[var(--animal-error)]">
              <AlertTriangle className="h-5 w-5" />
              Xóa thẻ #{tag}?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[var(--animal-text-body)]">
            Thẻ này sẽ bị xóa khỏi tất cả {total} ghi chú. Hành động này không
            thể hoàn tác.
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteTag}
              disabled={deleteTag.isPending}
            >
              {deleteTag.isPending ? "Đang xóa..." : "Xóa thẻ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={showRenameDialog} onOpenChange={setShowRenameDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-[var(--animal-primary)]" />
              Đổi tên thẻ #{tag}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRenameTag} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rename-tag-input">Tên thẻ mới</Label>
              <Input
                id="rename-tag-input"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Nhập tên thẻ mới"
                autoFocus
              />
              {allTags?.includes(newTagName.trim().toLowerCase()) &&
                newTagName.trim().toLowerCase() !== tag.toLowerCase() && (
                  <p className="text-xs font-semibold text-[#b8860b] dark:text-[var(--animal-warning)]">
                    Thẻ này đã tồn tại. Các ghi chú sẽ được gộp vào thẻ hiện có.
                  </p>
                )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowRenameDialog(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={
                  renameTag.isPending ||
                  !newTagName.trim() ||
                  newTagName.trim() === tag
                }
              >
                {renameTag.isPending ? "Đang lưu..." : "Đổi tên"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
