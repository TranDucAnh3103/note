import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Archive,
  Command,
  FileText,
  FolderOpen,
  LayoutTemplate,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui";
import { TemplateModal } from "@/components/notes";
import { useFolders, useNotes, useTags } from "@/hooks";
import {
  useCommandPaletteStore,
  useImportModalStore,
  useNoteModalStore,
  useThemeStore,
} from "@/store";
import { cn } from "@/lib/utils";

interface PaletteEntry {
  id: string;
  group: "Lệnh nhanh" | "Ghi chú" | "Thư mục" | "Thẻ";
  label: string;
  hint?: string;
  icon: "command" | "note" | "folder" | "tag" | "theme" | "plus" | "template" | "upload" | "archive" | "trash" | "settings";
  onSelect: () => void;
}

export default function CommandPalette() {
  const navigate = useNavigate();
  const { isOpen, closePalette } = useCommandPaletteStore();
  const { isDarkMode, toggleTheme } = useThemeStore();
  const { openCreateModal } = useNoteModalStore();
  const { openModal: openImportModal } = useImportModalStore();
  const { data: notesData } = useNotes({ limit: 40 });
  const { data: folders = [] } = useFolders();
  const { data: tags = [] } = useTags();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [isOpen]);

  const allEntries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const commands: PaletteEntry[] = [
      {
        id: "cmd-new-note",
        group: "Lệnh nhanh",
        label: "Tạo ghi chú mới",
        hint: "C",
        icon: "plus",
        onSelect: () => {
          closePalette();
          openCreateModal();
        },
      },
      {
        id: "cmd-new-from-template",
        group: "Lệnh nhanh",
        label: "Tạo ghi chú từ mẫu",
        hint: "Templates",
        icon: "template",
        onSelect: () => {
          closePalette();
          setShowTemplateModal(true);
        },
      },
      {
        id: "cmd-import-note",
        group: "Lệnh nhanh",
        label: "Nhập ghi chú từ file (.md, .txt, code)",
        icon: "upload",
        onSelect: () => {
          closePalette();
          openImportModal();
        },
      },
      {
        id: "cmd-toggle-theme",
        group: "Lệnh nhanh",
        label: isDarkMode
          ? "Chuyển sang giao diện Sáng"
          : "Chuyển sang giao diện Tối",
        icon: "theme",
        onSelect: () => {
          toggleTheme();
          closePalette();
        },
      },
      {
        id: "cmd-go-notes",
        group: "Lệnh nhanh",
        label: "Đi tới Tất cả ghi chú",
        icon: "note",
        onSelect: () => {
          closePalette();
          navigate("/notes");
        },
      },
      {
        id: "cmd-go-archived",
        group: "Lệnh nhanh",
        label: "Đi tới Ghi chú đã lưu trữ",
        icon: "archive",
        onSelect: () => {
          closePalette();
          navigate("/archived");
        },
      },
      {
        id: "cmd-go-trash",
        group: "Lệnh nhanh",
        label: "Đi tới Thùng rác",
        icon: "trash",
        onSelect: () => {
          closePalette();
          navigate("/trash");
        },
      },
      {
        id: "cmd-go-settings",
        group: "Lệnh nhanh",
        label: "Đi tới Cài đặt & Sao lưu",
        icon: "settings",
        onSelect: () => {
          closePalette();
          navigate("/settings");
        },
      },
    ];

    const notesList = (notesData?.notes || []).map<PaletteEntry>((n) => ({
      id: `note-${n._id}`,
      group: "Ghi chú",
      label: n.title || "Ghi chú không tiêu đề",
      hint: n.format === "code" ? n.language || "Code" : "Ghi chú",
      icon: "note",
      onSelect: () => {
        closePalette();
        navigate(`/notes/${n._id}`);
      },
    }));

    const foldersList = folders.map<PaletteEntry>((f) => ({
      id: `folder-${f._id}`,
      group: "Thư mục",
      label: f.name,
      hint: "Thư mục",
      icon: "folder",
      onSelect: () => {
        closePalette();
        navigate(`/folder/${f._id}`);
      },
    }));

    const tagsList = tags.map<PaletteEntry>((tag) => ({
      id: `tag-${tag}`,
      group: "Thẻ",
      label: `#${tag}`,
      hint: "Thẻ",
      icon: "tag",
      onSelect: () => {
        closePalette();
        navigate(`/tag/${encodeURIComponent(tag)}`);
      },
    }));

    const combined = [...commands, ...notesList, ...foldersList, ...tagsList];
    if (!q) {
      return [...commands, ...notesList.slice(0, 6)];
    }

    return combined
      .filter(
        (entry) =>
          entry.label.toLowerCase().includes(q) ||
          (entry.hint || "").toLowerCase().includes(q) ||
          entry.group.toLowerCase().includes(q),
      )
      .slice(0, 20);
  }, [
    query,
    notesData?.notes,
    folders,
    tags,
    isDarkMode,
    closePalette,
    openCreateModal,
    openImportModal,
    toggleTheme,
    navigate,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (allEntries.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % allEntries.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + allEntries.length) % allEntries.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = allEntries[activeIndex] || allEntries[0];
      target?.onSelect();
    }
  };

  const renderIcon = (kind: PaletteEntry["icon"]) => {
    switch (kind) {
      case "plus":
        return <Plus className="h-4 w-4 text-[var(--animal-primary)]" />;
      case "template":
        return <LayoutTemplate className="h-4 w-4 text-[var(--animal-primary)]" />;
      case "upload":
        return <Upload className="h-4 w-4 text-[var(--animal-primary)]" />;
      case "theme":
        return isDarkMode ? (
          <Sun className="h-4 w-4 text-[var(--animal-warning)]" />
        ) : (
          <Moon className="h-4 w-4 text-[var(--animal-text-body)]" />
        );
      case "folder":
        return <FolderOpen className="h-4 w-4 text-[var(--animal-primary)]" />;
      case "tag":
        return <Tag className="h-4 w-4 text-[var(--animal-primary)]" />;
      case "archive":
        return <Archive className="h-4 w-4 text-[var(--animal-warning)]" />;
      case "trash":
        return <Trash2 className="h-4 w-4 text-[var(--animal-error)]" />;
      case "settings":
        return <Settings className="h-4 w-4 text-[var(--animal-text-body)]" />;
      case "note":
        return <FileText className="h-4 w-4 text-[var(--animal-text-body)]" />;
      default:
        return <Command className="h-4 w-4 text-[var(--animal-text-body)]" />;
    }
  };

  return (
    <>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) closePalette();
        }}
      >
        <DialogContent className="sm:max-w-[580px] p-0 overflow-hidden gap-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Bảng lệnh nhanh MemoStack</DialogTitle>
            <DialogDescription>
              Tìm nhanh ghi chú, thư mục, thẻ hoặc thực thi thao tác.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 border-b border-[var(--animal-border-subtle)] px-4 py-3 bg-card">
            <Search
              aria-hidden="true"
              className="h-4 w-4 text-[var(--animal-text-muted)] shrink-0"
            />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Gõ lệnh, tên ghi chú, thư mục hoặc #thẻ..."
              aria-label="Tìm lệnh, ghi chú, thư mục hoặc thẻ"
              className="border-0 shadow-none focus-visible:ring-0 px-0 h-8 bg-transparent"
            />
            <kbd className="hidden sm:inline-flex items-center rounded-full border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)] px-2 py-0.5 text-[11px] font-bold text-[var(--animal-text-muted)]">
              Esc
            </kbd>
          </div>

          <div className="max-h-[55vh] overflow-y-auto overscroll-contain p-2 space-y-1">
            {allEntries.length === 0 ? (
              <div className="py-10 text-center text-xs font-semibold text-[var(--animal-text-muted)]">
                Không tìm thấy kết quả phù hợp.
              </div>
            ) : (
              allEntries.map((entry, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.onSelect}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-[14px] px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                      isSelected
                        ? "bg-[var(--animal-primary-bg)] text-[var(--animal-text)]"
                        : "hover:bg-[var(--animal-bg-secondary)]/70 text-[var(--animal-text-body)]",
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0">{renderIcon(entry.icon)}</span>
                      <span className="text-xs sm:text-sm font-bold truncate">
                        {entry.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--animal-text-muted)] shrink-0">
                      {entry.hint || entry.group}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <TemplateModal
        open={showTemplateModal}
        onOpenChange={setShowTemplateModal}
      />
    </>
  );
}
