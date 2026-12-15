import { useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useLocation, matchPath } from "react-router-dom";
import {
  useNoteModalStore,
  useSidebarStore,
  useThemeStore,
  useImportModalStore,
  useSettingsStore,
  useCommandPaletteStore,
} from "@/store";

interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: () => void;
  description: string;
}

const parseShortcutStr = (
  str: string,
  action: () => void,
  description: string,
): KeyboardShortcut => {
  const parts = str.toLowerCase().split("+");
  return {
    key: parts[parts.length - 1],
    ctrl: parts.includes("ctrl"),
    shift: parts.includes("shift"),
    alt: parts.includes("alt"),
    action,
    description,
  };
};

/**
 * Hook để xử lý keyboard shortcuts toàn cục (gắn listener 1 lần duy nhất)
 */
export const useKeyboardShortcuts = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { openCreateModal } = useNoteModalStore();
  const { openModal: openImportModal } = useImportModalStore();
  const { toggleSidebar } = useSidebarStore();
  const { toggleTheme } = useThemeStore();
  const { settings } = useSettingsStore();

  const focusSearch = useCallback(() => {
    const searchInput = document.querySelector<HTMLInputElement>(
      'input[type="search"], input[placeholder*="Tìm kiếm"], input[placeholder*="Search"]',
    );
    if (searchInput) {
      searchInput.focus();
    }
  }, []);

  const match = matchPath("/folder/:folderId", location.pathname);
  const currentFolderId = match?.params?.folderId || null;

  const shortcuts: KeyboardShortcut[] = useMemo(
    () => [
      parseShortcutStr(
        settings.shortcuts?.CREATE_NOTE || "Alt+N",
        () => openCreateModal(currentFolderId),
        "Tạo ghi chú mới",
      ),
      parseShortcutStr(
        settings.shortcuts?.SEARCH || "Alt+F",
        focusSearch,
        "Tìm kiếm",
      ),
      parseShortcutStr(
        settings.shortcuts?.TOGGLE_SIDEBAR || "Alt+B",
        toggleSidebar,
        "Mở/đóng sidebar",
      ),
      parseShortcutStr(
        settings.shortcuts?.TOGGLE_THEME || "Alt+D",
        toggleTheme,
        "Chuyển đổi chế độ sáng/tối",
      ),
      parseShortcutStr(
        settings.shortcuts?.IMPORT || "Alt+I",
        () => openImportModal(currentFolderId),
        "Nhập file",
      ),
      parseShortcutStr(
        settings.shortcuts?.GO_HOME || "Alt+H",
        () => navigate("/"),
        "Về trang chủ",
      ),
      {
        key: "/",
        action: focusSearch,
        description: "Tìm kiếm (phím tắt /)",
      },
    ],
    [
      settings.shortcuts,
      currentFolderId,
      openCreateModal,
      focusSearch,
      toggleSidebar,
      toggleTheme,
      openImportModal,
      navigate,
    ],
  );

  const shortcutsRef = useRef<KeyboardShortcut[]>(shortcuts);
  shortcutsRef.current = shortcuts;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        useCommandPaletteStore.getState().togglePalette();
        return;
      }

      const target = e.target as HTMLElement | null;
      const isInputFocused = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable),
      );

      if (isInputFocused && e.key !== "Escape") {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          const form = target?.closest("form");
          form?.requestSubmit();
        }
        return;
      }

      for (const shortcut of shortcutsRef.current) {
        const ctrlMatch = shortcut.ctrl
          ? e.ctrlKey || e.metaKey
          : !e.ctrlKey && !e.metaKey;
        const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.alt ? e.altKey : !e.altKey;
        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();

        if (keyMatch && ctrlMatch && shiftMatch && altMatch) {
          e.preventDefault();
          shortcut.action();
          return;
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  return shortcuts;
};

export default useKeyboardShortcuts;
