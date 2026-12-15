import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Home,
  FileText,
  Archive,
  Trash2,
  Tag,
  X,
  Settings,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import { useFolders, useTags, useNoteStats, useIsMobile, useI18n } from "@/hooks";
import { useSidebarStore } from "@/store";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { FolderList } from "@/components/folders";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

export default function Sidebar() {
  const location = useLocation();
  const { isOpen, isMobileOpen, closeMobileSidebar } = useSidebarStore();
  const { settings } = useSettingsStore();
  const { data: folders, isLoading: foldersLoading } = useFolders();
  const { data: tags } = useTags();
  const { data: noteStats } = useNoteStats();
  const trashCount = noteStats?.trashedCount || 0;
  const isMobile = useIsMobile();
  const { user } = useAuthStore();
  const { t } = useI18n();

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!isMobile || !isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeMobileSidebar();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMobile, isMobileOpen, closeMobileSidebar]);

  const navItems: Array<{
    path: string;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { path: "/", label: t("app.home"), icon: Home },
    { path: "/notes", label: t("app.notes"), icon: FileText },
    { path: "/archived", label: t("note.archive"), icon: Archive },
    {
      path: "/trash",
      label: t("app.trash"),
      icon: Trash2,
      badge: trashCount > 0 ? trashCount : undefined,
    },
    { path: "/statistics", label: t("app.statistics"), icon: BarChart3 },
    { path: "/settings", label: t("app.settings"), icon: Settings },
  ];

  if (user?.role === "admin") {
    navItems.push({
      path: "/admin/users",
      label: t("admin.users"),
      icon: ShieldCheck,
    });
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b-[1.5px] border-[var(--animal-border-subtle)]">
        <Link
          to="/"
          onClick={closeMobileSidebar}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="w-9 h-9 rounded-[14px] bg-[var(--animal-primary)] flex items-center justify-center shadow-[0_3px_0_0_var(--animal-shadow-btn)] shrink-0">
            <FileText className="h-5 w-5 text-white" />
          </div>
          <span className="font-extrabold text-xl tracking-tight text-[var(--animal-text)] truncate">
            {settings.appName}
          </span>
        </Link>
        {isMobile && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Đóng menu"
            onClick={closeMobileSidebar}
          >
            <X className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Điều hướng chính"
        className="flex-1 overflow-y-auto overscroll-contain py-4 space-y-6"
      >
        {/* Main nav */}
        <div className="space-y-1.5 px-3">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={closeMobileSidebar}
                className={cn(
                  "flex items-center gap-3 px-4 py-2.5 rounded-full transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] text-sm font-semibold",
                  isActive
                    ? "bg-[var(--animal-primary)] text-white shadow-[var(--animal-shadow-sm)]"
                    : "text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)] hover:text-[var(--animal-text)]",
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate flex-1">{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "min-w-[24px] px-2 py-0.5 rounded-full text-center text-xs font-bold tabular-nums shrink-0",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-muted)]",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Folders */}
        <div>
          <FolderList folders={folders || []} isLoading={foldersLoading} />
        </div>

        {/* Tags */}
        {tags && tags.length > 0 && (
          <div className="px-3">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-xs font-bold text-[var(--animal-text-muted)] uppercase tracking-wider">
                {t("app.tags")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 px-2">
              {tags.slice(0, 12).map((tag) => {
                const encodedTag = encodeURIComponent(tag);
                const isTagActive = location.pathname === `/tag/${encodedTag}`;
                return (
                  <Link
                    key={tag}
                    to={`/tag/${encodedTag}`}
                    onClick={closeMobileSidebar}
                    className={cn(
                      "inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-colors border",
                      isTagActive
                        ? "bg-[var(--animal-primary)] text-white border-transparent"
                        : "bg-[var(--animal-bg-secondary)] text-[var(--animal-text-body)] border-[var(--animal-border-subtle)] hover:border-[var(--animal-border-hover)]",
                    )}
                  >
                    <Tag className="h-3 w-3" />
                    <span className="truncate max-w-[120px]">{tag}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>
    </div>
  );

  // Desktop sidebar
  if (!isMobile) {
    return (
      <aside
        className={cn(
          "h-[100dvh] border-r-[1.5px] border-[var(--animal-border-subtle)] bg-card overflow-hidden flex-shrink-0 transition-[width] duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
          isOpen ? "w-[272px]" : "w-0 border-r-0",
        )}
      >
        <div className="w-[272px] h-full">{sidebarContent}</div>
      </aside>
    );
  }

  // Mobile sidebar (drawer)
  if (!isMobileOpen) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={closeMobileSidebar}
        className="fixed inset-0 bg-[#2b2118]/55 animate-animal-fade-in"
      />

      {/* Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu điều hướng"
        className="fixed inset-y-0 left-0 w-[min(290px,84vw)] bg-card border-r-2 border-[var(--animal-border)]/70 shadow-[var(--animal-shadow-lg)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] gpu-panel animate-animal-drawer-in"
      >
        {sidebarContent}
      </aside>
    </div>
  );
}
