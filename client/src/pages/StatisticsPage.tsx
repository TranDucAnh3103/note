import { Link } from "react-router-dom";
import {
  BarChart3,
  FileText,
  FolderOpen,
  Tag,
  Archive,
  Trash2,
  Calendar,
  Code2,
} from "lucide-react";
import { useNoteStats, useI18n } from "@/hooks";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingScreen,
} from "@/components/ui";

const formatMonthLabel = (year: number, month: number) => {
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString("vi-VN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

export default function StatisticsPage() {
  const { t } = useI18n();
  const { data: statsData, isLoading, isError, refetch } = useNoteStats();

  if (isLoading) {
    return <LoadingScreen text={t("common.loading")} />;
  }

  if (isError || !statsData) {
    return (
      <div className="max-w-xl mx-auto py-10 text-center space-y-3">
        <p className="text-sm font-semibold text-[var(--animal-error)]">
          Không thể tải dữ liệu thống kê.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 rounded-full bg-[var(--animal-primary)] text-white text-sm font-bold"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const topStats = [
    {
      label: "Đang hoạt động",
      value: statsData.activeCount,
      icon: FileText,
      bg: "#19c8b9",
      to: "/notes",
    },
    {
      label: t("note.archive"),
      value: statsData.archivedCount,
      icon: Archive,
      bg: "#9a835a",
      to: "/archived",
    },
    {
      label: t("app.trash"),
      value: statsData.trashedCount,
      icon: Trash2,
      bg: "#e05a5a",
      to: "/trash",
    },
    {
      label: t("app.folders"),
      value: statsData.totalFolders,
      icon: FolderOpen,
      bg: "#6fba2c",
      to: "/notes",
    },
    {
      label: t("app.tags"),
      value: statsData.totalTags,
      icon: Tag,
      bg: "#e59266",
      to: "/notes",
    },
  ];

  const monthlyItems = statsData.byMonth.map((item) => ({
    key: `${item.year}-${item.month}`,
    label: formatMonthLabel(item.year, item.month),
    count: item.count,
  }));
  const maxNoteCount = Math.max(...monthlyItems.map((m) => m.count), 1);

  const sortedFolders = statsData.byFolder.slice(0, 8);
  const maxFolderCount = Math.max(...sortedFolders.map((f) => f.count), 1);

  const formatItems = [
    {
      key: "markdown",
      label: "Markdown",
      count: statsData.byFormat.markdown,
      color: "#19c8b9",
    },
    {
      key: "code",
      label: "Code",
      count: statsData.byFormat.code,
      color: "#6fba2c",
    },
    {
      key: "plain",
      label: "Văn bản thuần",
      count: statsData.byFormat.plain,
      color: "#e59266",
    },
  ];
  const maxFormatCount = Math.max(...formatItems.map((f) => f.count), 1);

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-animal-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-[16px] bg-[var(--animal-primary-bg)]">
            <BarChart3 className="h-6 w-6 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)]">
              {t("app.statistics")}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--animal-text-muted)] tabular-nums">
              Tổng cộng {statsData.totalCount} ghi chú (không tính thùng rác) •{" "}
              {statsData.pinnedCount} đang ghim
            </p>
          </div>
        </div>
      </div>

      {/* Overview Stats - 5 aligned KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {topStats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="block">
            <Card hoverable className="p-4 sm:p-5 h-full">
              <div className="flex items-center gap-3">
                <div
                  className="p-2.5 rounded-[14px] text-white shrink-0"
                  style={{ backgroundColor: stat.bg }}
                >
                  <stat.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-black text-[var(--animal-text)] leading-none tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-[var(--animal-text-muted)] mt-1.5 truncate">
                    {stat.label}
                  </p>
                </div>
              </div>
            </Card>
          </Link>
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
            <CardDescription>6 tháng gần đây (số liệu chính xác)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3.5">
              {monthlyItems.map((item) => (
                <div key={item.key} className="flex items-center gap-3">
                  <span className="text-xs sm:text-sm font-semibold w-24 text-[var(--animal-text-muted)] shrink-0">
                    {item.label}
                  </span>
                  <div className="flex-1 bg-[var(--animal-bg-secondary)] border border-[var(--animal-border-subtle)] rounded-full h-4 overflow-hidden">
                    <div
                      className="h-full bg-[var(--animal-primary)] rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${(item.count / maxNoteCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-bold w-10 text-right text-[var(--animal-text)] tabular-nums shrink-0">
                    {item.count}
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
            <CardDescription>
              Chỉ tính ghi chú đang hoạt động trong mỗi thư mục
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sortedFolders.length > 0 ? (
              <div className="space-y-3.5">
                {sortedFolders.map((folder) => (
                  <div key={folder.id} className="flex items-center gap-3">
                    <span
                      className="text-xs sm:text-sm font-semibold w-28 truncate text-[var(--animal-text-body)] shrink-0"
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
                    <span className="text-sm font-bold w-10 text-right text-[var(--animal-text)] tabular-nums shrink-0">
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

      {/* Notes by Format */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-[var(--animal-primary)]" />
            Phân loại định dạng ghi chú
          </CardTitle>
          <CardDescription>
            Thống kê theo chế độ hiển thị của ghi chú đang hoạt động
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {formatItems.map((item) => (
              <div
                key={item.key}
                className="rounded-[16px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/50 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--animal-text)]">
                    {item.label}
                  </span>
                  <span className="text-base font-black text-[var(--animal-text)] tabular-nums">
                    {item.count}
                  </span>
                </div>
                <div className="bg-[var(--animal-bg-secondary)] border border-[var(--animal-border-subtle)] rounded-full h-3 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      width: `${(item.count / maxFormatCount) * 100}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
