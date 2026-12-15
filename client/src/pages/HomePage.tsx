import { Link } from "react-router-dom";
import {
  FileText,
  FolderOpen,
  Tag,
  TrendingUp,
  Plus,
  ArrowRight,
  BookOpen,
  LogIn,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useNotes, useFolders, useTags, useI18n } from "@/hooks";
import { useNoteModalStore } from "@/store";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { NoteCard } from "@/components/notes";

export default function HomePage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { data: notesData, isLoading: notesLoading } = useNotes({ limit: 4 });
  const { data: folders } = useFolders();
  const { data: tags } = useTags();
  const { openCreateModal } = useNoteModalStore();
  const { settings } = useSettingsStore();
  const { t } = useI18n();

  const recentNotes = notesData?.notes || [];
  const totalNotes = notesData?.pagination.total || 0;

  const stats = [
    {
      label: t("home.total_notes"),
      value: totalNotes,
      icon: FileText,
      bg: "#19c8b9",
    },
    {
      label: t("app.folders"),
      value: folders?.length || 0,
      icon: FolderOpen,
      bg: "#6fba2c",
    },
    {
      label: t("app.tags"),
      value: tags?.length || 0,
      icon: Tag,
      bg: "#e59266",
    },
  ];

  const guestHighlights = [
    {
      title: "Ghi chú Markdown & Code",
      desc: "Soạn thảo nhanh với trình chỉnh sửa mượt mà, lưu tự động và đính kèm tệp.",
      icon: FileText,
      bg: "#19c8b9",
    },
    {
      title: "Thư mục & Thẻ thông minh",
      desc: "Sắp xếp ghi chú theo thư mục màu sắc, gắn tag và tìm kiếm tức thì.",
      icon: FolderOpen,
      bg: "#6fba2c",
    },
    {
      title: "PWA mượt mà & Bảo mật 30 ngày",
      desc: "Trải nghiệm như ứng dụng gốc trên mobile, đồng bộ trợ lý AI và giữ đăng nhập 30 ngày.",
      icon: Smartphone,
      bg: "#e59266",
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto animate-animal-fade-in motion-reduce:animate-none">
      {/* Welcome section */}
      {(settings.showWelcome || !isAuthenticated) && (
        <section className="rounded-[22px] sm:rounded-[24px] border-2 border-[var(--animal-border-subtle)] bg-card p-4 sm:p-6 md:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--animal-primary-bg)] px-3 py-1 text-xs font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] mb-2.5 sm:mb-3">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Không gian ghi chú ấm áp</span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[var(--animal-text)] mb-1.5 sm:mb-2">
            {settings.appName}
          </h1>
          <p className="text-sm sm:text-base text-[var(--animal-text-body)] mb-4 sm:mb-5 max-w-xl leading-relaxed line-clamp-2 sm:line-clamp-none">
            {settings.welcomeMessage}
          </p>
          <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
            <Button onClick={() => openCreateModal()} className="gap-1.5 sm:gap-2 px-4 sm:px-5">
              <Plus className="h-4 w-4 shrink-0" />
              <span className="truncate">{t("note.create")}</span>
            </Button>
            {!isAuthenticated && (
              <Link to="/login" className="shrink-0">
                <Button variant="outline" className="gap-1.5 sm:gap-2 px-3.5 sm:px-5">
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>Đăng nhập</span>
                </Button>
              </Link>
            )}
          </div>
        </section>
      )}

      {!isAuthenticated ? (
        <>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {guestHighlights.map((item) => (
              <Card key={item.title} className="p-5">
                <div
                  className="w-11 h-11 rounded-[16px] text-white flex items-center justify-center mb-3.5"
                  style={{ backgroundColor: item.bg }}
                >
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-[var(--animal-text)] mb-1.5">
                  {item.title}
                </h2>
                <p className="text-sm text-[var(--animal-text-body)] leading-relaxed">
                  {item.desc}
                </p>
              </Card>
            ))}
          </section>

          <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/50">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold text-base text-[var(--animal-text)]">
                  Đăng nhập khi bạn sẵn sàng ghi chú
                </h2>
                <p className="text-sm text-[var(--animal-text-body)] mt-0.5">
                  Toàn bộ ghi chú, thư mục và trợ lý AI của bạn được đồng bộ an toàn và lưu phiên đăng nhập đến 30 ngày.
                </p>
              </div>
            </div>
            <div className="flex flex-nowrap items-center gap-2 shrink-0">
              <Link to="/register">
                <Button variant="outline" size="sm">
                  Tạo tài khoản
                </Button>
              </Link>
              <Link to="/login">
                <Button size="sm" className="gap-1.5">
                  <LogIn className="h-4 w-4" />
                  Đăng nhập
                </Button>
              </Link>
            </div>
          </Card>
        </>
      ) : (
        <>

      {/* Stats */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-3 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5">
              <div
                className="w-9 h-9 sm:w-auto sm:h-auto p-2 sm:p-3 rounded-[12px] sm:rounded-[16px] text-white shrink-0 inline-flex items-center justify-center self-start sm:self-auto"
                style={{ backgroundColor: stat.bg }}
              >
                <stat.icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-lg sm:text-2xl font-black text-[var(--animal-text)] leading-none tabular-nums">
                  {stat.value}
                </p>
                <p className="text-[11px] sm:text-sm font-semibold text-[var(--animal-text-muted)] mt-1 truncate">
                  {stat.label}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </section>

      {/* Recent notes */}
      <section>
        <div className="flex items-center justify-between mb-4 gap-2">
          <h2 className="text-xl font-bold text-[var(--animal-text)] flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("home.recent_notes")}
          </h2>
          <Link to="/notes">
            <Button variant="ghost" size="sm" className="gap-1.5">
              {t("home.view_all")}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {notesLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="card" className="h-44" />
            ))}
          </div>
        ) : recentNotes.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentNotes.map((note) => (
              <NoteCard key={note._id} note={note} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("home.empty_title")}
            description={t("home.empty_desc")}
            action={{
              label: t("note.create"),
              onClick: () => openCreateModal(),
            }}
          />
        )}
      </section>

      {/* Quick access folders */}
      {folders && folders.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-[var(--animal-text)] mb-4 flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("home.your_folders")}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {folders.slice(0, 5).map((folder) => (
              <Link key={folder._id} to={`/folder/${folder._id}`}>
                <Card hoverable className="p-4 h-full">
                  <div
                    className="w-10 h-10 rounded-[14px] mb-3 flex items-center justify-center"
                    style={{ backgroundColor: `${folder.color}22` }}
                  >
                    <FolderOpen
                      className="h-5 w-5"
                      style={{ color: folder.color }}
                    />
                  </div>
                  <h3 className="font-bold text-sm text-[var(--animal-text)] truncate">
                    {folder.name}
                  </h3>
                  <p className="text-xs font-medium text-[var(--animal-text-muted)] mt-0.5 tabular-nums">
                    {folder.notesCount || 0} {t("notes.count")}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
