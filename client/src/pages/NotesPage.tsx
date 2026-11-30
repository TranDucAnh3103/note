import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  FileText,
  FolderOpen,
  Tag as TagIcon,
  LucideIcon,
  LayoutGrid,
  List,
} from "lucide-react";
import { useNotes, useFolder, useI18n } from "@/hooks";
import { useSearchStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import { NoteGrid } from "@/components/notes";
import { Button, Pagination } from "@/components/ui";

const PAGE_SIZE = 24;

export default function NotesPage() {
  const { folderId, tag } = useParams();
  const { searchQuery, selectedSort } = useSearchStore();
  const { data: folder } = useFolder(folderId || "");
  const { settings, updateSettings } = useSettingsStore();
  const { t } = useI18n();
  const [page, setPage] = useState(1);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="p-2.5 rounded-[16px] shrink-0"
            style={{ backgroundColor: `${pageColor}22` }}
          >
            <PageIcon className="h-6 w-6" style={{ color: pageColor }} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--animal-text)] truncate">
              {pageTitle}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[var(--animal-text-muted)]">
              {total} {t("notes.count")}
            </p>
          </div>
        </div>

        <div className="flex gap-1.5 shrink-0">
          <Button
            variant={settings.viewMode === "grid" ? "default" : "outline"}
            size="icon"
            aria-label="Chế độ xem lưới"
            aria-pressed={settings.viewMode === "grid"}
            onClick={() => updateSettings({ viewMode: "grid" })}
          >
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button
            variant={settings.viewMode === "compact" ? "default" : "outline"}
            size="icon"
            aria-label="Chế độ xem danh sách"
            aria-pressed={settings.viewMode === "compact"}
            onClick={() => updateSettings({ viewMode: "compact" })}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Notes grid */}
      <NoteGrid
        notes={notes}
        isLoading={isLoading}
        viewMode={settings.viewMode}
        searchQuery={searchQuery}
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
    </div>
  );
}
