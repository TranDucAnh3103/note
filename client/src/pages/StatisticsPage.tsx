import { useMemo } from "react";
import {
  BarChart3,
  FileText,
  FolderOpen,
  Tag,
  Archive,
  Calendar,
} from "lucide-react";
import { useNotes, useFolders, useTags, useI18n } from "@/hooks";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingScreen,
} from "@/components/ui";

const STATS_SAMPLE_LIMIT = 200;

export default function StatisticsPage() {
  const { t } = useI18n();
  const { data: activeNotesData, isLoading: activeLoading } = useNotes({
    limit: STATS_SAMPLE_LIMIT,
  });
  const { data: archivedNotesData, isLoading: archivedLoading } = useNotes({
    limit: STATS_SAMPLE_LIMIT,
    isArchived: true,
  });
  const { data: folders, isLoading: foldersLoading } = useFolders();
  const { data: tags, isLoading: tagsLoading } = useTags();

  const isLoading =
    activeLoading || archivedLoading || foldersLoading || tagsLoading;

  const totalActiveNotes = activeNotesData?.pagination?.total || 0;
  const totalArchivedNotes = archivedNotesData?.pagination?.total || 0;
  const totalNotes = totalActiveNotes + totalArchivedNotes;
  const totalFolders = folders?.length || 0;
  const totalTags = tags?.length || 0;

  const isSampled =
    totalActiveNotes > STATS_SAMPLE_LIMIT ||
    totalArchivedNotes > STATS_SAMPLE_LIMIT;

  const notesByMonth = useMemo(() => {
    const activeNotes = activeNotesData?.notes || [];
    const archivedNotesList = archivedNotesData?.notes || [];
    const allNotes = [...activeNotes, ...archivedNotesList];

    const buckets: Record<string, number> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthKey = d.toLocaleDateString("vi-VN", {
        month: "short",
        year: "numeric",
      });
      buckets[monthKey] = 0;
    }

    for (const note of allNotes) {
      const noteDate = new Date(note.createdAt);
      const monthKey = noteDate.toLocaleDateString("vi-VN", {
        month: "short",
        year: "numeric",
      });
      if (buckets[monthKey] !== undefined) {
        buckets[monthKey]++;
      }
    }

    return buckets;
  }, [activeNotesData?.notes, archivedNotesData?.notes]);

  const sortedFolders = useMemo(() => {
    if (!folders) return [];
    return [...folders]
      .map((folder) => ({
        id: folder._id,
        name: folder.name,
        count: folder.notesCount || 0,
        color: folder.color,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [folders]);

  const stats = [
    {
      label: t("app.notes"),
      value: totalNotes,
      icon: FileText,
      bg: "#19c8b9",
    },
    {
      label: t("note.archive"),
      value: totalArchivedNotes,
      icon: Archive,
      bg: "#9a835a",
    },
    {
      label: t("app.folders"),
      value: totalFolders,
      icon: FolderOpen,
      bg: "#6fba2c",
    },
    {
      label: t("app.tags"),
      value: totalTags,
      icon: Tag,
      bg: "#e59266",
    },
  ];

  const maxNoteCount = Math.max(...Object.values(notesByMonth), 1);
  const maxFolderCount = Math.max(...sortedFolders.map((f) => f.count), 1);

  if (isLoading) {
    return <LoadingScreen text={t("common.loading")} />;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-animal-fade-in">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-[16px] bg-[var(--animal-primary-bg)]">
          <BarChart3 className="h-6 w-6 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)]">
            {t("app.statistics")}
          </h1>
          {isSampled && (
            <p className="text-xs text-[var(--animal-text-muted)]">
              Biểu đồ theo tháng được tính trên {STATS_SAMPLE_LIMIT} ghi chú gần
              nhất mỗi loại để tối ưu bộ nhớ.
            </p>
          )}
        </div>
      </div>

      {/* Overview Stats - 4 cards aligned */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div
                className="p-2.5 rounded-[14px] text-white shrink-0"
                style={{ backgroundColor: stat.bg }}
              >
                <stat.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-black text-[var(--animal-text)] leading-none">
                  {stat.value}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-[var(--animal-text-muted)] mt-1 truncate">
                  {stat.label}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Notes by Month */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[var(--animal-primary)]" />
              Ghi chú theo tháng
            </CardTitle>
            <CardDescription>6 tháng gần đây</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3.5">
              {Object.entries(notesByMonth).map(([month, count]) => (
                <div key={month} className="flex items-center gap-3">
                  <span className="text-xs sm:text-sm font-semibold w-24 text-[var(--animal-text-muted)] shrink-0">
                    {month}
                  </span>
                  <div className="flex-1 bg-[var(--animal-bg-secondary)] border border-[var(--animal-border-subtle)] rounded-full h-4 overflow-hidden">
                    <div
                      className="h-full bg-[var(--animal-primary)] rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${(count / maxNoteCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-bold w-8 text-right text-[var(--animal-text)]">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Notes per Folder */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="h-5 w-5 text-[var(--animal-primary)]" />
              Ghi chú theo thư mục
            </CardTitle>
            <CardDescription>Top thư mục có nhiều ghi chú</CardDescription>
          </CardHeader>
          <CardContent>
            {sortedFolders.length > 0 ? (
              <div className="space-y-3.5">
                {sortedFolders.map((folder) => (
                  <div key={folder.id} className="flex items-center gap-3">
                    <span
                      className="text-xs sm:text-sm font-semibold w-24 truncate text-[var(--animal-text-body)] shrink-0"
                      title={folder.name}
                    >
                      {folder.name}
                    </span>
                    <div className="flex-1 bg-[var(--animal-bg-secondary)] border border-[var(--animal-border-subtle)] rounded-full h-4 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          width: `${(folder.count / maxFolderCount) * 100}%`,
                          backgroundColor: folder.color,
                        }}
                      />
                    </div>
                    <span className="text-sm font-bold w-8 text-right text-[var(--animal-text)]">
                      {folder.count}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[var(--animal-text-muted)] text-sm">
                Chưa có thư mục nào
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
