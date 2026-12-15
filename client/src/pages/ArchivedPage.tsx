import { useEffect, useState } from "react";
import { Archive, CheckSquare } from "lucide-react";
import { useNotes, useI18n } from "@/hooks";
import { useSearchStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import {
  NoteGrid,
  ViewModeSwitcher,
  SortDonutMenu,
  BulkActionBar,
} from "@/components/notes";
import { Button, Pagination } from "@/components/ui";

const PAGE_SIZE = 24;

export default function ArchivedPage() {
  const { searchQuery, selectedSort } = useSearchStore();
  const { settings, updateSettings } = useSettingsStore();
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [searchQuery, selectedSort.value, selectedSort.order]);

  const { data: notesData, isLoading } = useNotes({
    isArchived: true,
    search: searchQuery || undefined,
    sort: selectedSort.value,
    order: selectedSort.order,
    page,
    limit: PAGE_SIZE,
  });

  const notes = notesData?.notes || [];
  const total = notesData?.pagination.total || 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Page header */}
      <div className="flex flex-nowrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-nowrap items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="p-2 sm:p-2.5 rounded-[16px] bg-[var(--animal-warning)]/20 shrink-0">
            <Archive className="h-5 w-5 sm:h-6 sm:w-6 text-[#b8860b] dark:text-[var(--animal-warning)]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[var(--animal-text)] truncate">
              {t("notes.archived_title")}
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
          <Button
            variant={selectionMode ? "default" : "outline"}
            size="sm"
            aria-label="Chọn nhiều ghi chú"
            onClick={() => {
              setSelectionMode((prev) => !prev);
              setSelectedIds([]);
            }}
            className="gap-1.5 px-2.5 lg:px-3 whitespace-nowrap shrink-0"
            aria-pressed={selectionMode}
          >
            <CheckSquare className="h-4 w-4 shrink-0" />
            <span className="hidden lg:inline">Chọn</span>
          </Button>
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
        emptyMessage={t("notes.archived_empty")}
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
        isArchivedView
        onSelectAll={() => setSelectedIds(notes.map((n) => n.id))}
        onClearSelection={() => {
          setSelectedIds([]);
          setSelectionMode(false);
        }}
      />
    </div>
  );
}
