import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  FileText,
  FolderOpen,
  Tag as TagIcon,
  LucideIcon,
  Bot,
  FolderKanban,
  CheckSquare,
  SlidersHorizontal,
} from "lucide-react";
import { useNotes, useFolder, useI18n } from "@/hooks";
import { useSearchStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import {
  NoteGrid,
  SmartCaptureModal,
  AiOrganizeModal,
  ViewModeSwitcher,
  SortDonutMenu,
  BulkActionBar,
} from "@/components/notes";
import {
  DonutMenu,
  Pagination,
  type DonutMenuItem,
} from "@/components/ui";

const PAGE_SIZE = 24;

export default function NotesPage() {
  const { folderId, tag } = useParams();
  const { searchQuery, selectedSort } = useSearchStore();
  const { data: folder } = useFolder(folderId || "");
  const { settings, updateSettings } = useSettingsStore();
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [showSmartCapture, setShowSmartCapture] = useState(false);
  const [showOrganize, setShowOrganize] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [folderId, tag, searchQuery, selectedSort.value, selectedSort.order]);

  const { data: notesData, isLoading } = useNotes({
    folderId,
    tag,
    search: searchQuery || undefined,
    sort: selectedSort.value,
    order: selectedSort.order,
    page,
    limit: PAGE_SIZE,
  });

  const notes = notesData?.notes || [];
  const total = notesData?.pagination.total || 0;

  let pageTitle = t("notes.all");
  let PageIcon: LucideIcon = FileText;
  let pageColor = "#19c8b9";

  if (folder) {
    pageTitle = folder.name;
    PageIcon = FolderOpen;
    pageColor = folder.color;
  } else if (tag) {
    pageTitle = `#${decodeURIComponent(tag)}`;
    PageIcon = TagIcon;
  } else if (searchQuery) {
    pageTitle = `${t("app.search")}: "${searchQuery}"`;
  }

  const actionItems: DonutMenuItem[] = [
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
    ...(settings.aiEnabled && !folderId && !tag
      ? [
          {
            id: "smart-capture",
            label: "Dán nhanh AI",
            shortLabel: "Dán AI",
            icon: Bot,
            onSelect: () => setShowSmartCapture(true),
          },
          {
            id: "ai-organize",
            label: "AI Sắp xếp ghi chú",
            shortLabel: "AI Sắp xếp",
            icon: FolderKanban,
            onSelect: () => setShowOrganize(true),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Page header */}
      <div className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-nowrap items-center gap-2.5 sm:gap-3 min-w-0">
          <div
            className="p-2 sm:p-2.5 rounded-[16px] shrink-0"
            style={{ backgroundColor: `${pageColor}22` }}
          >
            <PageIcon className="h-5 w-5 sm:h-6 sm:w-6" style={{ color: pageColor }} />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[var(--animal-text)] truncate">
              {pageTitle}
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
            items={actionItems}
            title="Thao tác"
            triggerIcon={SlidersHorizontal}
            triggerLabel="Thao tác"
            ariaLabel="Mở vòng thao tác ghi chú (chọn nhiều, AI)"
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
        emptyMessage={
          searchQuery
            ? `Không tìm thấy ghi chú phù hợp với "${searchQuery}"`
            : folder
              ? `Chưa có ghi chú nào trong "${folder.name}"`
              : tag
                ? `Không có ghi chú với thẻ #${decodeURIComponent(tag)}`
                : t("home.empty_title")
        }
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

      <SmartCaptureModal
        open={showSmartCapture}
        onOpenChange={setShowSmartCapture}
      />
      <AiOrganizeModal
        open={showOrganize}
        onOpenChange={setShowOrganize}
      />
    </div>
  );
}
