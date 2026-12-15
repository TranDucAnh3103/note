import { useState } from "react";
import {
  Archive,
  CheckSquare,
  FolderInput,
  Hash,
  Layers,
  Trash2,
  X,
} from "lucide-react";
import { Button, DonutMenu, Input, Select, type DonutMenuItem } from "@/components/ui";
import {
  useBulkArchiveNotes,
  useBulkDeleteNotes,
  useBulkTagNotes,
  useFolders,
  useMoveNotes,
} from "@/hooks";
import toast from "react-hot-toast";

interface BulkActionBarProps {
  selectedIds: string[];
  allVisibleIds: string[];
  isArchivedView?: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
}

export default function BulkActionBar({
  selectedIds,
  allVisibleIds,
  isArchivedView = false,
  onSelectAll,
  onClearSelection,
}: BulkActionBarProps) {
  const { data: folders } = useFolders();
  const moveNotes = useMoveNotes();
  const bulkArchive = useBulkArchiveNotes();
  const bulkTag = useBulkTagNotes();
  const bulkDelete = useBulkDeleteNotes();

  const [showMovePicker, setShowMovePicker] = useState(false);
  const [targetFolderId, setTargetFolderId] = useState<string>("");
  const [showTagInput, setShowTagInput] = useState(false);
  const [tagValue, setTagValue] = useState("");

  if (selectedIds.length === 0) return null;

  const allSelected =
    allVisibleIds.length > 0 &&
    allVisibleIds.every((id) => selectedIds.includes(id));

  const handleMove = async () => {
    await moveNotes.mutateAsync({
      noteIds: selectedIds,
      folderId: targetFolderId || null,
    });
    setShowMovePicker(false);
    onClearSelection();
  };

  const handleTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagValue
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tags.length === 0) return;
    await bulkTag.mutateAsync({ noteIds: selectedIds, addTags: tags });
    setTagValue("");
    setShowTagInput(false);
    onClearSelection();
  };

  const handleArchive = async () => {
    await bulkArchive.mutateAsync({
      noteIds: selectedIds,
      isArchived: !isArchivedView,
    });
    onClearSelection();
  };

  const handleDelete = async () => {
    const res = await bulkDelete.mutateAsync(selectedIds);
    toast.success(`Đã chuyển ${res.deletedCount} ghi chú vào thùng rác`);
    onClearSelection();
  };

  const donutItems: DonutMenuItem[] = [
    {
      id: "move",
      label: "Chuyển thư mục",
      shortLabel: "Thư mục",
      icon: FolderInput,
      active: showMovePicker,
      onSelect: () => {
        setShowMovePicker((v) => !v);
        setShowTagInput(false);
      },
    },
    {
      id: "tag",
      label: "Gắn thẻ hàng loạt",
      shortLabel: "Gắn thẻ",
      icon: Hash,
      active: showTagInput,
      onSelect: () => {
        setShowTagInput((v) => !v);
        setShowMovePicker(false);
      },
    },
    {
      id: "archive",
      label: isArchivedView ? "Bỏ lưu trữ" : "Lưu trữ ghi chú",
      shortLabel: isArchivedView ? "Bỏ lưu trữ" : "Lưu trữ",
      icon: Archive,
      disabled: bulkArchive.isPending,
      onSelect: handleArchive,
    },
    {
      id: "select-all",
      label: allSelected ? "Bỏ chọn trang" : "Chọn cả trang",
      shortLabel: allSelected ? "Bỏ chọn" : "Chọn hết",
      icon: CheckSquare,
      onSelect: allSelected ? onClearSelection : onSelectAll,
    },
    {
      id: "delete",
      label: "Chuyển vào thùng rác",
      shortLabel: "Xóa",
      icon: Trash2,
      destructive: true,
      disabled: bulkDelete.isPending,
      onSelect: handleDelete,
    },
  ];

  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 mx-auto max-w-4xl rounded-[22px] border-2 border-[var(--animal-primary)]/60 bg-card px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-[var(--animal-shadow-lg)] space-y-2.5 animate-animal-fade-up motion-reduce:animate-none">
      <div className="flex flex-nowrap items-center justify-between gap-2">
        <div className="flex flex-nowrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--animal-primary)] px-3 py-1 text-xs font-extrabold text-white whitespace-nowrap shrink-0 tabular-nums">
            {selectedIds.length} đã chọn
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={allSelected ? onClearSelection : onSelectAll}
            className="hidden sm:inline-flex gap-1 h-8 text-xs whitespace-nowrap"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{allSelected ? "Bỏ chọn trang" : "Chọn cả trang"}</span>
          </Button>
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
          {/* Mobile: single Donut trigger */}
          <div className="sm:hidden">
            <DonutMenu
              items={donutItems}
              title="Thao tác"
              triggerIcon={Layers}
              triggerLabel="Thao tác"
              labelBreakpoint="always"
              ariaLabel="Mở vòng thao tác hàng loạt"
              triggerVariant="default"
              triggerSize="sm"
              triggerClassName="px-3"
            />
          </div>

          {/* Desktop/Tablet: direct buttons */}
          <div className="hidden sm:flex flex-nowrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowMovePicker((v) => !v);
                setShowTagInput(false);
              }}
              className="gap-1 h-8 text-xs"
            >
              <FolderInput className="h-3.5 w-3.5" />
              <span>Thư mục</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowTagInput((v) => !v);
                setShowMovePicker(false);
              }}
              className="gap-1 h-8 text-xs"
            >
              <Hash className="h-3.5 w-3.5" />
              <span>Gắn thẻ</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleArchive}
              disabled={bulkArchive.isPending}
              className="gap-1 h-8 text-xs"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>{isArchivedView ? "Bỏ lưu trữ" : "Lưu trữ"}</span>
            </Button>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={bulkDelete.isPending}
              className="gap-1 h-8 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa</span>
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Thoát chọn nhiều"
            onClick={onClearSelection}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {showMovePicker && (
        <div className="flex flex-nowrap items-center gap-2 pt-2 border-t border-[var(--animal-border-subtle)]">
          <Select
            aria-label="Chọn thư mục đích"
            value={targetFolderId}
            onChange={(e) => setTargetFolderId(e.target.value)}
            wrapperClassName="flex-1 min-w-0"
          >
            <option value="">Không có thư mục</option>
            {folders?.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            size="sm"
            onClick={handleMove}
            disabled={moveNotes.isPending}
            className="shrink-0 whitespace-nowrap"
          >
            Chuyển
          </Button>
        </div>
      )}

      {showTagInput && (
        <form
          onSubmit={handleTag}
          className="flex flex-nowrap items-center gap-2 pt-2 border-t border-[var(--animal-border-subtle)]"
        >
          <Input
            value={tagValue}
            onChange={(e) => setTagValue(e.target.value)}
            placeholder="Nhập các thẻ (cách nhau dấu phẩy)..."
            aria-label="Nhập thẻ cần gắn hàng loạt"
            className="flex-1 min-w-0"
          />
          <Button
            type="submit"
            size="sm"
            disabled={bulkTag.isPending || !tagValue.trim()}
            className="shrink-0 whitespace-nowrap"
          >
            Áp dụng
          </Button>
        </form>
      )}
    </div>
  );
}
