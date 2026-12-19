import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useLocation, matchPath } from "react-router-dom";
import { useDebouncedCallback } from "use-debounce";
import {
  Menu,
  Search,
  Moon,
  Sun,
  Plus,
  X,
  LogIn,
  LogOut,
  Upload,
  User as UserIcon,
  Settings,
  ShieldCheck,
  Command,
  LayoutTemplate,
  SlidersHorizontal,
} from "lucide-react";
import { Button, Input, DonutMenu, type DonutMenuItem } from "@/components/ui";
import { TemplateModal } from "@/components/notes";
import NotificationBell from "./NotificationBell";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/DropdownMenu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/AlertDialog";
import {
  useThemeStore,
  useSidebarStore,
  useNoteModalStore,
  useSearchStore,
  useImportModalStore,
  useCommandPaletteStore,
} from "@/store";
import { useAuthStore } from "@/store/authStore";
import { DEBOUNCE_DELAY } from "@/constants";
import { useIsMobile, useI18n } from "@/hooks";

const SEARCHABLE_PREFIXES = ["/notes", "/folder/", "/archived", "/trash", "/tag/"];

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const { toggleSidebar, toggleMobileSidebar } = useSidebarStore();
  const { openCreateModal } = useNoteModalStore();
  const { openModal: openImportModal } = useImportModalStore();
  const { openPalette } = useCommandPaletteStore();
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const { user, isAuthenticated, logout } = useAuthStore();
  const { searchQuery, setSearchQuery, clearSearch } = useSearchStore();
  const isMobile = useIsMobile();
  const { t } = useI18n();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const mobileUtilityItems: DonutMenuItem[] = [
    {
      id: "cmd-palette",
      label: "Bảng lệnh (Ctrl+K)",
      shortLabel: "Lệnh nhanh",
      icon: Command,
      onSelect: () => openPalette(),
    },
    {
      id: "templates",
      label: "Tạo từ mẫu",
      shortLabel: "Mẫu",
      icon: LayoutTemplate,
      onSelect: () => setShowTemplateModal(true),
    },
    {
      id: "import",
      label: "Nhập từ file",
      shortLabel: "Nhập file",
      icon: Upload,
      onSelect: () => openImportModal(currentFolderId),
    },
    {
      id: "theme",
      label: isDarkMode ? "Giao diện Sáng" : "Giao diện Tối",
      shortLabel: isDarkMode ? "Sáng" : "Tối",
      icon: isDarkMode ? Sun : Moon,
      onSelect: () => toggleTheme(),
    },
  ];

  const desktopCreateItems: DonutMenuItem[] = [
    {
      id: "new-note",
      label: t("note.create_short"),
      shortLabel: "Tạo mới",
      icon: Plus,
      onSelect: () => openCreateModal(currentFolderId),
    },
    {
      id: "from-template",
      label: "Tạo từ mẫu",
      shortLabel: "Từ mẫu",
      icon: LayoutTemplate,
      onSelect: () => setShowTemplateModal(true),
    },
    {
      id: "import-file",
      label: "Nhập ghi chú từ file",
      shortLabel: "Nhập file",
      icon: Upload,
      onSelect: () => openImportModal(currentFolderId),
    },
  ];

  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  const match = matchPath("/folder/:folderId", location.pathname);
  const currentFolderId = match?.params?.folderId || null;

  const confirmLogout = () => {
    setShowLogoutDialog(false);
    logout();
    queryClient.clear();
    navigate("/login");
  };

  const debouncedSetSearch = useDebouncedCallback((value: string) => {
    setSearchQuery(value);
    if (value) {
      const isAlreadyOnNotesView = SEARCHABLE_PREFIXES.some((prefix) =>
        location.pathname.startsWith(prefix),
      );
      if (!isAlreadyOnNotesView) {
        navigate("/notes");
      }
    }
  }, DEBOUNCE_DELAY);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setLocalQuery(value);
    debouncedSetSearch(value);
  };

  const handleClearSearch = () => {
    debouncedSetSearch.cancel();
    setLocalQuery("");
    clearSearch();
    setIsSearchOpen(false);
  };

  return (
    <>
      <AlertDialog open={showLogoutDialog} onOpenChange={setShowLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.logout_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("common.logout_confirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmLogout}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("common.logout")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <header className="sticky top-0 z-30 border-b-[1.5px] border-[var(--animal-border-subtle)] bg-card pt-[env(safe-area-inset-top)]">
        <div className="flex flex-nowrap items-center justify-between h-16 px-3 sm:px-4 gap-2">
          {/* Left section */}
          <div className="flex flex-nowrap items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Mở hoặc đóng thanh bên"
              onClick={isMobile ? toggleMobileSidebar : toggleSidebar}
              className="shrink-0"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Search - Desktop */}
            {!isMobile && isAuthenticated && (
              <div className="relative w-44 lg:w-64 xl:w-80 min-w-0">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--animal-text-muted)]"
                />
                <Input
                  type="search"
                  aria-label="Tìm kiếm ghi chú"
                  placeholder="Tìm kiếm ghi chú..."
                  className="pl-10 pr-10"
                  value={localQuery}
                  onChange={handleSearchChange}
                />
                {localQuery && (
                  <button
                    type="button"
                    aria-label="Xóa tìm kiếm"
                    onClick={handleClearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--animal-text-muted)] hover:bg-[var(--animal-bg-secondary)] hover:text-[var(--animal-text)] transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right section */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Search button - Mobile */}
            {isMobile && isAuthenticated && (
              <Button
                variant={isSearchOpen ? "secondary" : "ghost"}
                size="icon"
                aria-label="Tìm kiếm"
                aria-expanded={isSearchOpen}
                onClick={() => setIsSearchOpen((prev) => !prev)}
              >
                <Search className="h-5 w-5" />
              </Button>
            )}

            {/* Mobile: Notification Bell + single Utility Donut */}
            {isMobile && isAuthenticated && (
              <>
                <NotificationBell />
                <DonutMenu
                  items={mobileUtilityItems}
                  title="Tiện ích"
                  triggerIcon={SlidersHorizontal}
                  ariaLabel="Tiện ích nhanh — nhấn giữ hoặc chạm để mở"
                  triggerVariant="outline"
                  triggerSize="icon"
                />
              </>
            )}

            {/* Desktop controls */}
            {!isMobile && isAuthenticated && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Mở bảng lệnh nhanh (Ctrl+K)"
                  onClick={openPalette}
                  className="gap-1.5 px-2.5"
                >
                  <Command className="h-3.5 w-3.5" />
                  <span className="text-xs font-bold">Ctrl+K</span>
                </Button>
                <NotificationBell />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={
                    isDarkMode
                      ? "Chuyển sang chế độ sáng"
                      : "Chuyển sang chế độ tối"
                  }
                  onClick={toggleTheme}
                >
                  {isDarkMode ? (
                    <Sun className="h-5 w-5 text-[var(--animal-warning)]" />
                  ) : (
                    <Moon className="h-5 w-5" />
                  )}
                </Button>
                <DonutMenu
                  items={desktopCreateItems}
                  title="Tạo ghi chú"
                  triggerIcon={Plus}
                  triggerLabel={t("note.create_short")}
                  ariaLabel="Tạo ghi chú mới — bấm để tạo ngay hoặc nhấn giữ để mở mẫu / nhập file"
                  triggerVariant="default"
                  triggerSize="default"
                  primaryTapAction={() => openCreateModal(currentFolderId)}
                />
              </>
            )}

            {/* Guest Theme Toggle */}
            {!isAuthenticated && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={
                  isDarkMode
                    ? "Chuyển sang chế độ sáng"
                    : "Chuyển sang chế độ tối"
                }
                onClick={toggleTheme}
              >
                {isDarkMode ? (
                  <Sun className="h-5 w-5 text-[var(--animal-warning)]" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </Button>
            )}

            {/* User Account menu / Guest Login button */}
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label="Tài khoản người dùng"
                    className="border-[1.5px] border-[var(--animal-border)]/70"
                  >
                    <UserIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <div className="px-3 py-2">
                    <p className="text-sm font-bold text-[var(--animal-text)] truncate">
                      {user?.username || "Người dùng"}
                    </p>
                    <p className="text-xs text-[var(--animal-text-muted)] truncate">
                      {user?.email || ""}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/settings")}>
                    <Settings className="h-4 w-4 mr-2" />
                    {t("app.settings")}
                  </DropdownMenuItem>
                  {user?.role === "admin" && (
                    <DropdownMenuItem onClick={() => navigate("/admin/users")}>
                      <ShieldCheck className="h-4 w-4 mr-2" />
                      {t("admin.users")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setShowLogoutDialog(true)}
                    className="text-[var(--animal-error)] focus:text-[var(--animal-error)] focus:bg-[var(--animal-error)]/10"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    {t("common.logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/login")}
                className="gap-1.5"
              >
                <LogIn className="h-4 w-4" />
                <span>Đăng nhập</span>
              </Button>
            )}
          </div>
        </div>

        {/* Mobile search bar */}
        {isMobile && isAuthenticated && isSearchOpen && (
          <div className="border-t border-[var(--animal-border-subtle)] bg-card px-3 py-3 animate-animal-fade-up motion-reduce:animate-none">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--animal-text-muted)]"
              />
              <Input
                type="search"
                aria-label="Tìm kiếm ghi chú"
                placeholder="Tìm kiếm ghi chú..."
                className="pl-10 pr-10"
                value={localQuery}
                onChange={handleSearchChange}
                autoFocus
              />
              {localQuery && (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--animal-text-muted)] hover:bg-[var(--animal-bg-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>
      {isAuthenticated && (
        <TemplateModal
          open={showTemplateModal}
          onOpenChange={setShowTemplateModal}
          defaultFolderId={currentFolderId}
        />
      )}
    </>
  );
}
