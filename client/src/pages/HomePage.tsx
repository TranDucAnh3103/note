import { Link } from "react-router-dom";
import {
  FileText,
  FolderOpen,
  Tag,
  TrendingUp,
  Plus,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useNotes, useFolders, useTags, useI18n } from "@/hooks";
import { useNoteModalStore } from "@/store";
import { useSettingsStore } from "@/store/settingsStore";
import { Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { NoteCard } from "@/components/notes";

export default function HomePage() {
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

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-animal-fade-up">
      {/* Welcome section */}
      {settings.showWelcome && (
        <section className="rounded-[24px] border-2 border-[var(--animal-border-subtle)] bg-card p-6 md:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--animal-primary-bg)] px-3 py-1 text-xs font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Không gian ghi chú ấm áp</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)] mb-2">
            {settings.appName}
          </h1>
          <p className="text-sm sm:text-base text-[var(--animal-text-body)] mb-5 max-w-xl leading-relaxed">
            {settings.welcomeMessage}
          </p>
          <Button onClick={() => openCreateModal()} className="gap-2">
            <Plus className="h-4 w-4" />
            {t("note.create")}
          </Button>
        </section>
      )}

      {/* Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4 sm:p-5">
            <div className="flex items-center gap-3.5">
              <div
                className="p-3 rounded-[16px] text-white shrink-0"
                style={{ backgroundColor: stat.bg }}
              >
                <stat.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-black text-[var(--animal-text)] leading-none">
                  {stat.value}
                </p>
                <p className="text-sm font-semibold text-[var(--animal-text-muted)] mt-1 truncate">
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
                  <p className="text-xs font-medium text-[var(--animal-text-muted)] mt-0.5">
                    {folder.notesCount || 0} {t("notes.count")}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
