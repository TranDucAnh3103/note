import { useState } from "react";
import { Link, useLocation, matchPath } from "react-router-dom";
import {
  Archive,
  BarChart3,
  Bot,
  Command,
  FileText,
  Home,
  LayoutTemplate,
  Plus,
  Upload,
} from "lucide-react";
import { DonutMenu, type DonutMenuItem } from "@/components/ui";
import { SmartCaptureModal, TemplateModal } from "@/components/notes";
import {
  useCommandPaletteStore,
  useImportModalStore,
  useNoteModalStore,
  useSettingsStore,
} from "@/store";
import { useI18n } from "@/hooks";
import { cn } from "@/lib/utils";

export default function MobileBottomNav() {
  const location = useLocation();
  const { openCreateModal } = useNoteModalStore();
  const { openModal: openImportModal } = useImportModalStore();
  const { openPalette } = useCommandPaletteStore();
  const { settings } = useSettingsStore();
  const { t } = useI18n();

  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showSmartCapture, setShowSmartCapture] = useState(false);

  const match = matchPath("/folder/:folderId", location.pathname);
  const currentFolderId = match?.params?.folderId || null;

  const isHome = location.pathname === "/";
  const isNotes =
    location.pathname.startsWith("/notes") ||
    location.pathname.startsWith("/folder/") ||
    location.pathname.startsWith("/tag/");
  const isArchived = location.pathname === "/archived";
  const isStats = location.pathname === "/statistics";

  const createDonutItems: DonutMenuItem[] = [
    {
      id: "new-note",
      label: "Ghi chú mới",
      shortLabel: "Tạo mới",
      icon: Plus,
      onSelect: () => openCreateModal(currentFolderId),
    },
    {
      id: "template",
      label: "Tạo từ mẫu",
      shortLabel: "Mẫu",
      icon: LayoutTemplate,
      onSelect: () => setShowTemplateModal(true),
    },
    settings.aiEnabled
      ? {
          id: "smart-ai",
          label: "Dán nhanh AI",
          shortLabel: "AI Nhanh",
          icon: Bot,
          onSelect: () => setShowSmartCapture(true),
        }
      : {
          id: "cmd-palette",
          label: "Bảng lệnh nhanh",
          shortLabel: "Tìm nhanh",
          icon: Command,
          onSelect: () => openPalette(),
        },
    {
      id: "import",
      label: "Nhập từ file",
      shortLabel: "Nhập file",
      icon: Upload,
      onSelect: () => openImportModal(currentFolderId),
    },
  ];

  return (
    <>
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
            <DonutMenu
              items={createDonutItems}
              title="Tạo nhanh"
              triggerIcon={Plus}
              ariaLabel="Tạo ghi chú mới — chạm để tạo ngay hoặc nhấn giữ để mở vòng chọn mẫu, AI, nhập file"
              triggerVariant="default"
              triggerSize="icon"
              primaryTapAction={() => openCreateModal(currentFolderId)}
              triggerClassName="h-12 w-12 -mt-4 [&_svg]:h-6 [&_svg]:w-6"
            />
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

      <TemplateModal
        open={showTemplateModal}
        onOpenChange={setShowTemplateModal}
        defaultFolderId={currentFolderId}
      />
      <SmartCaptureModal
        open={showSmartCapture}
        onOpenChange={setShowSmartCapture}
      />
    </>
  );
}
