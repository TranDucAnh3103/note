import { ReactNode, useEffect } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import {
  Sidebar,
  Header,
  MobileBottomNav,
  CommandPalette,
} from "@/components/layout";
import {
  NoteModal,
  ImportNoteModal,
  NoteDeleteDialog,
} from "@/components/notes";
import { FolderModal } from "@/components/folders";
import { FloatingChat } from "@/components/ui";
import { LoginPromptDialog } from "@/components/auth";
import {
  useCopyProtection,
  useKeyboardShortcuts,
  useOfflineSync,
} from "@/hooks";
import { useSettingsStore } from "@/store/settingsStore";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/api/auth";

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  // Chặn copy ngoài vùng note-content
  useCopyProtection();

  // Keyboard shortcuts
  useKeyboardShortcuts();

  const { settings } = useSettingsStore();
  const userId = useAuthStore((state) => state.user?._id);
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const updateAuth = useAuthStore((state) => state.updateAuth);
  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync();

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    authApi
      .getMe()
      .then((res: any) => {
        if (!cancelled && res?.success && res?.data) {
          updateAuth(res.data);
        }
      })
      .catch(() => {
        // Handled globally by axios interceptor on 401
      });
    return () => {
      cancelled = true;
    };
  }, [token, updateAuth]);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* Skip link for keyboard & screen-reader users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-[var(--animal-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white focus:shadow-[var(--animal-shadow-base)]"
      >
        Chuyển tới nội dung chính
      </a>

      {/* Sidebar */}
      <Sidebar />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <Header />

        {isAuthenticated && (!isOnline || pendingCount > 0) && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-nowrap items-center justify-between gap-2 border-b border-[var(--animal-border-subtle)] bg-[var(--animal-warning)]/15 px-3 sm:px-4 py-2 text-xs font-bold text-[var(--animal-text)]"
          >
            <div className="flex flex-nowrap items-center gap-2 min-w-0">
              <WifiOff className="h-4 w-4 text-[var(--animal-warning)] shrink-0" />
              <span className="truncate">
                {!isOnline
                  ? "Đang ngoại tuyến (Offline) — thay đổi sẽ tự đồng bộ khi có mạng."
                  : `Có ${pendingCount} thay đổi ngoại tuyến đang chờ đồng bộ.`}
              </span>
              {pendingCount > 0 && (
                <span className="hidden sm:inline-flex shrink-0 px-2 py-0.5 rounded-full bg-card border border-[var(--animal-border-subtle)] tabular-nums">
                  {pendingCount} chờ gửi
                </span>
              )}
            </div>
            {isOnline && pendingCount > 0 && (
              <button
                type="button"
                onClick={() => syncNow()}
                disabled={isSyncing}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full bg-[var(--animal-primary)] px-3 py-1 text-white font-bold hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw
                  className={isSyncing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                />
                <span>{isSyncing ? "Đang đồng bộ..." : "Đồng bộ ngay"}</span>
              </button>
            )}
          </div>
        )}

        {/* Page content */}
          <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6 focus-visible:outline-2 focus-visible:outline-[var(--animal-primary)] focus-visible:outline-offset-[-2px]"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Shared Modals */}
      <LoginPromptDialog />
      {isAuthenticated && (
        <>
          <NoteModal />
          <ImportNoteModal />
          <FolderModal />
          <NoteDeleteDialog />
          <CommandPalette />
        </>
      )}
      {settings.aiEnabled && <FloatingChat key={userId ?? "guest"} />}
    </div>
  );
}
