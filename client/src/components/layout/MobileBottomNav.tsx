import { Link, useLocation, matchPath } from "react-router-dom";
import { Home, FileText, Plus, Archive, BarChart3 } from "lucide-react";
import { useNoteModalStore } from "@/store";
import { useI18n } from "@/hooks";
import { cn } from "@/lib/utils";

export default function MobileBottomNav() {
  const location = useLocation();
  const { openCreateModal } = useNoteModalStore();
  const { t } = useI18n();

  const match = matchPath("/folder/:folderId", location.pathname);
  const currentFolderId = match?.params?.folderId || null;

  const isHome = location.pathname === "/";
  const isNotes =
    location.pathname.startsWith("/notes") ||
    location.pathname.startsWith("/folder/") ||
    location.pathname.startsWith("/tag/");
  const isArchived = location.pathname === "/archived";
  const isStats = location.pathname === "/statistics";

  return (
    <nav
      aria-label="Điều hướng di động"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t-[1.5px] border-[var(--animal-border-subtle)] bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 items-center h-16 px-2">
        <Link
          to="/"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[14px] transition-colors",
            isHome
              ? "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] font-bold"
              : "text-[var(--animal-text-muted)] font-medium",
          )}
        >
          <Home className="h-5 w-5" />
          <span className="text-[11px] leading-tight">{t("app.home")}</span>
        </Link>

        <Link
          to="/notes"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[14px] transition-colors",
            isNotes
              ? "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] font-bold"
              : "text-[var(--animal-text-muted)] font-medium",
          )}
        >
          <FileText className="h-5 w-5" />
          <span className="text-[11px] leading-tight">{t("app.notes")}</span>
        </Link>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => openCreateModal(currentFolderId)}
            aria-label={t("note.create")}
            className="inline-flex h-12 w-12 -mt-4 items-center justify-center rounded-full bg-[var(--animal-primary)] text-white shadow-[0_4px_0_0_var(--animal-shadow-btn)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--animal-shadow-btn)] transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <Link
          to="/archived"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[14px] transition-colors",
            isArchived
              ? "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] font-bold"
              : "text-[var(--animal-text-muted)] font-medium",
          )}
        >
          <Archive className="h-5 w-5" />
          <span className="text-[11px] leading-tight">{t("note.archive")}</span>
        </Link>

        <Link
          to="/statistics"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-[14px] transition-colors",
            isStats
              ? "text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] font-bold"
              : "text-[var(--animal-text-muted)] font-medium",
          )}
        >
          <BarChart3 className="h-5 w-5" />
          <span className="text-[11px] leading-tight">
            {t("app.statistics")}
          </span>
        </Link>
      </div>
    </nav>
  );
}
