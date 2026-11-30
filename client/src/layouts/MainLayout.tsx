import { ReactNode, useEffect } from "react";
import { Sidebar, Header, MobileBottomNav } from "@/components/layout";
import {
  NoteModal,
  ImportNoteModal,
  NoteDeleteDialog,
} from "@/components/notes";
import { FolderModal } from "@/components/folders";
import { FloatingChat } from "@/components/ui";
import { LoginPromptDialog } from "@/components/auth";
import { useCopyProtection, useKeyboardShortcuts } from "@/hooks";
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
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const updateAuth = useAuthStore((state) => state.updateAuth);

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

        {/* Page content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6 focus:outline-none"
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
        </>
      )}
      {settings.aiEnabled && <FloatingChat />}
    </div>
  );
}
