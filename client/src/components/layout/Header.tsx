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
  SlidersHorizontal,
  X,
  LogIn,
  LogOut,
  Upload,
  User as UserIcon,
  Settings,
  ShieldCheck,
  Command,
  LayoutTemplate,
} from "lucide-react";
import { Button, Input } from "@/components/ui";
import { TemplateModal } from "@/components/notes";
import NotificationBell from "./NotificationBell";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
import { SORT_OPTIONS, DEBOUNCE_DELAY } from "@/constants";
import { useIsMobile, useI18n } from "@/hooks";
import { cn } from "@/lib/utils";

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
  const {
    searchQuery,
    selectedSort,
    setSearchQuery,
    setSelectedSort,
    clearSearch,
  } = useSearchStore();
  const isMobile = useIsMobile();
  const { t } = useI18n();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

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
        <div className="flex items-center justify-between h-16 px-3 sm:px-4 gap-2">
          {/* Left section */}
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Mở hoặc đóng thanh bên"
              onClick={isMobile ? toggleMobileSidebar : toggleSidebar}
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Search - Desktop */}
            {!isMobile && isAuthenticated && (
              <div className="relative w-64 lg:w-80">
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
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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

            {/* Sort menu */}
            {isAuthenticated && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Sắp xếp theo">
                    <SlidersHorizontal className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>Sắp xếp theo</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {SORT_OPTIONS.map((option) => {
                    const active =
                      selectedSort.value === option.value &&
                      selectedSort.order === option.order;
                    return (
                      <DropdownMenuItem
                        key={`${option.value}-${option.order}`}
                        onClick={() => setSelectedSort(option)}
                        className={cn(
                          active &&
                            "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] font-bold",
                        )}
                      >
                        {option.label}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Command Palette & Notifications (Authenticated) */}
            {isAuthenticated && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Mở bảng lệnh nhanh (Ctrl+K)"
                  onClick={openPalette}
                  className="hidden sm:inline-flex gap-1.5 px-2.5"
                >
                  <Command className="h-3.5 w-3.5" />
                  <span className="text-xs font-bold">Ctrl+K</span>
                </Button>
                <NotificationBell />
              </>
            )}

            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              aria-label={
                isDarkMode ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"
              }
              onClick={toggleTheme}
            >
              {isDarkMode ? (
                <Sun className="h-5 w-5 text-[var(--animal-warning)]" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>

            {/* Templates button */}
            {isAuthenticated && (
              <Button
                variant="outline"
                size="icon"
                aria-label="Tạo ghi chú từ mẫu"
                title="Mẫu ghi chú"
                onClick={() => setShowTemplateModal(true)}
              >
                <LayoutTemplate className="h-4 w-4" />
              </Button>
            )}

            {/* Import button */}
            <Button
              variant="outline"
              size="icon"
              aria-label="Nhập ghi chú từ file"
              onClick={() => openImportModal(currentFolderId)}
            >
              <Upload className="h-4 w-4" />
            </Button>

            {/* New note button - Desktop/Tablet (mobile has bottom nav +) */}
            <Button
              onClick={() => openCreateModal(currentFolderId)}
              className="hidden md:inline-flex gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>{t("note.create_short")}</span>
            </Button>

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
