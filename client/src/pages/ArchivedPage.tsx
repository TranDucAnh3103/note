import { useEffect, useState } from "react";
import { Archive } from "lucide-react";
import { useNotes, useI18n } from "@/hooks";
import { useSearchStore } from "@/store";
import { NoteGrid } from "@/components/notes";
import { Pagination } from "@/components/ui";

const PAGE_SIZE = 24;

export default function ArchivedPage() {
  const { searchQuery, selectedSort } = useSearchStore();
  const { t } = useI18n();
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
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
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-[16px] bg-[var(--animal-warning)]/20 shrink-0">
          <Archive className="h-6 w-6 text-[#b8860b] dark:text-[var(--animal-warning)]" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--animal-text)]">
            {t("notes.archived_title")}
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[var(--animal-text-muted)]">
            {total} {t("notes.count")}
          </p>
        </div>
      </div>

      {/* Notes grid */}
      <NoteGrid
        notes={notes}
        isLoading={isLoading}
        searchQuery={searchQuery}
        emptyMessage={t("notes.archived_empty")}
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
