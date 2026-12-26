import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Pin,
  Archive,
  Trash2,
  Edit,
  FolderOpen,
  Tag,
  Clock,
  Calendar,
  Bot,
  Download,
  MoreHorizontal,
  Copy,
  Code2,
  Eye,
  FileText,
  Maximize2,
  Minimize2,
  Share2,
  MessageSquare,
  MapPin,
  Plus,
  ListTree,
  History,
  BookmarkPlus,
  FileCode2,
  Printer,
  Link2,
  Focus,
  X,
  SlidersHorizontal,
  GitBranch,
  CheckSquare,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  useNote,
  useUpdateNote,
  useTogglePin,
  useToggleArchive,
  useDeleteNote,
  useNoteShare,
  useCreateOwnerComment,
  useUpdateCommentStatus,
  useDeleteOwnerComment,
  useNoteBacklinks,
  useCreateTemplate,
  useI18n,
  NOTES_QUERY_KEY,
} from "@/hooks";
import { useNoteModalStore, useSettingsStore } from "@/store";
import { Button, Badge, DonutMenu, LoadingScreen, EmptyState, type DonutMenuItem } from "@/components/ui";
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
  NoteRenderer,
  AnchoredNoteViewer,
  CommentPanel,
  ShareNoteModal,
  NoteToc,
  RevisionHistoryModal,
} from "@/components/notes";
import {
  formatSmartDate,
  linkifyText,
  exportAsTxt,
  exportAsMd,
  exportAsHtml,
  exportAsPdf,
  getLanguageLabel,
  extractMarkdownToc,
  toggleChecklistItem,
} from "@/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { aiApi } from "@/api/ai";
import AiTaskStatus from "@/components/notes/AiTaskStatus";
import MermaidBlock from "@/components/notes/MermaidBlock";
import { useAiChatStore } from "@/store/aiChatStore";
import { noteApi, plainNoteTitle } from "@/api/notes";
import type { AiAssistAction, AiAssistResult, AiNoteSource, CommentAnchor } from "@/types";
import { cn } from "@/lib/utils";

function hasOpenMarkdownFence(content: string): boolean {
  let openFence: string | undefined;
  for (const line of content.split("\n")) {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (!match) continue;
    if (!openFence) {
      openFence = match[1];
    } else if (match[1].startsWith(openFence) && !match[2].trim()) {
      openFence = undefined;
    }
  }
  return Boolean(openFence);
}

export default function NoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: note, isLoading, error } = useNote(id || "");
  const { data: shareData } = useNoteShare(id || "");
  const { data: backlinks = [] } = useNoteBacklinks(id || "");
  const updateNote = useUpdateNote();
  const createTemplate = useCreateTemplate();
  const { openEditModal, openCreateModal } = useNoteModalStore();
  const { settings } = useSettingsStore();
  const togglePin = useTogglePin();
  const toggleArchive = useToggleArchive();
  const deleteNote = useDeleteNote();
  const createOwnerComment = useCreateOwnerComment(id || "");
  const updateCommentStatus = useUpdateCommentStatus(id || "");
  const deleteOwnerComment = useDeleteOwnerComment(id || "");
  const { t } = useI18n();

  const articleRef = useRef<HTMLElement | null>(null);
  const openAiChat = useAiChatStore((state) => state.open);
  const [selectedExcerpt, setSelectedExcerpt] = useState("");
  const [related, setRelated] = useState<{ noteId: string; sources: AiNoteSource[]; semanticAvailable: boolean } | null>(null);
  const [isFindingRelated, setIsFindingRelated] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showRevisionsModal, setShowRevisionsModal] = useState(false);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [showToc, setShowToc] = useState(true);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isPinMode, setIsPinMode] = useState(false);
  const [pendingAnchor, setPendingAnchor] = useState<CommentAnchor | null>(
    null,
  );
  const [activeCommentId, setActiveCommentId] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryNoteId, setSummaryNoteId] = useState<string | null>(null);
  const [summaryMode, setSummaryMode] = useState("brief");
  const [summaryPreview, setSummaryPreview] = useState<{ noteId: string; summary: string; tags: string[]; updatedAt: string } | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [isSavingSummary, setIsSavingSummary] = useState(false);
  const [pendingAssist, setPendingAssist] = useState<{ noteId: string; action: AiAssistAction; label: string } | null>(null);
  const isAssisting = pendingAssist !== null;
  const [assistResult, setAssistResult] = useState<{
    noteId: string;
    updatedAt: string;
    title: string;
    action: AiAssistAction;
    addition?: string;
    content: string;
    diagram?: { code: string; caption: string };
    items?: string[];
    truncated?: boolean;
    replacements?: AiAssistResult["replacements"];
  } | null>(null);
  const [renderedDiagram, setRenderedDiagram] = useState<string | null>(null);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [diagramType, setDiagramType] = useState("auto");
  const [assistSaveError, setAssistSaveError] = useState("");
  const onDiagramRendered = useCallback((source: string, success: boolean) => {
    setRenderedDiagram(success ? source : null);
  }, []);
  const assistWriteInFlight = useRef(false);
  const [viewSource, setViewSource] = useState(false);
  const [wideMode, setWideMode] = useState(false);

  // Sync deep-link ?comment=<id> to open comment panel and highlight comment
  useEffect(() => {
    const commentParam = searchParams.get("comment");
    if (commentParam) {
      setShowCommentsPanel(true);
      setActiveCommentId(commentParam);
    }
  }, [searchParams]);

  // Allow Esc key to exit Focus/Zen reading mode
  useEffect(() => {
    if (!isZenMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsZenMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZenMode]);

  const tocItems = useMemo(() => {
    if (!note || (note.format || "markdown") !== "markdown") return [];
    return extractMarkdownToc(note.content || "");
  }, [note]);

  if (isLoading) {
    return <LoadingScreen text={t("common.loading")} />;
  }

  if (error || !note) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="alert"
          title={t("note.not_found")}
          description={t("note.not_found_desc")}
          action={{
            label: t("note.back_to_list"),
            onClick: () => navigate("/notes"),
          }}
        />
      </div>
    );
  }

  const preview = summaryPreview?.noteId === note._id ? summaryPreview : null;
  const canSaveSummary = Boolean(preview && preview.updatedAt === note.updatedAt);
  const handleSummarize = async () => {
    if (isSummarizing || isSavingSummary) return;
    setSummaryError("");
    setSummaryPreview(null);
    setIsSummarizing(true);
    try {
      const result = await aiApi.summarizeNote(note._id, summaryMode);
      if (!result?.summary?.trim()) throw new Error("AI không trả về nội dung tóm tắt.");
      setSummaryPreview({ ...result, noteId: note._id });
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Không thể tạo tóm tắt.");
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSaveSummary = async (saveTags: boolean) => {
    if (!preview || !canSaveSummary || isSavingSummary) return;
    setSummaryError("");
    setIsSavingSummary(true);
    try {
      const saved = saveTags
        ? await updateNote.mutateAsync({
            id: note._id,
            data: {
              tags: [...new Set([...note.tags, ...preview.tags])].slice(0, 10),
              expectedUpdatedAt: preview.updatedAt,
            },
          })
        : await aiApi.saveSummary(note._id, preview.summary, preview.updatedAt);
      queryClient.setQueryData([...NOTES_QUERY_KEY, note._id], saved);
      setSummaryPreview({ ...preview, updatedAt: saved.updatedAt });
      if (!saveTags) {
        setSummaryNoteId(null);
        toast.success("Đã lưu bản tóm tắt");
      }
      void queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Không thể lưu thay đổi.");
      void queryClient.invalidateQueries({ queryKey: [...NOTES_QUERY_KEY, note._id] });
    } finally {
      setIsSavingSummary(false);
    }
  };

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(note.content || "");
      toast.success("Đã sao chép nội dung");
    } catch {
      toast.error("Không thể sao chép");
    }
  };

  const confirmDelete = () => {
    deleteNote.mutate(note._id, {
      onSuccess: () => navigate("/notes"),
    });
    setShowDeleteDialog(false);
  };

  const findRelatedNotes = async () => {
    setIsFindingRelated(true);
    try {
      const result = await aiApi.searchNotes({ noteId: note._id, limit: 5 });
      setRelated({ ...result, noteId: note._id });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể tìm ghi chú liên quan.");
    } finally {
      setIsFindingRelated(false);
    }
  };

  const handleAssist = async (action: AiAssistAction, label: string) => {
    if (!note.content?.trim() || isAssisting) return;
    setPendingAssist({ noteId: note._id, action, label });
    try {
      const res = await aiApi.assist({
        content: selectedExcerpt && note.content.includes(selectedExcerpt) ? selectedExcerpt : note.content,
        action,
        language: note.language,
        diagramType,
      });
      setRenderedDiagram(null);
      setAssistSaveError("");
      setSelectedTasks(res.items ?? []);
      setAssistResult({
        noteId: note._id,
        updatedAt: note.updatedAt,
        title: label,
        action,
        addition: res.addition,
        content: res.result,
        diagram: res.diagram,
        items: res.items,
        truncated: res.truncated,
        replacements: res.replacements,
      });
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể chạy trợ lý AI",
      );
    } finally {
      setPendingAssist(null);
    }
  };

  const usableExcerpt = selectedExcerpt && note.content?.includes(selectedExcerpt) ? selectedExcerpt : "";
  const activeAssist = assistResult?.noteId === note._id ? assistResult : null;
  const isImprovement = activeAssist?.action === "improve-note";
  const assistMarkdown = isImprovement ? activeAssist?.addition ?? "" : activeAssist?.diagram
    ? ["```mermaid", activeAssist.diagram.code.trim(), "```", "", activeAssist.diagram.caption].join("\n").trim()
    : activeAssist?.items
      ? selectedTasks.map((item) => "- [ ] " + item).join("\n")
      : activeAssist?.content ?? "";
  const isAssistStale = Boolean(activeAssist && activeAssist.updatedAt !== note.updatedAt);
  const canSaveAssist = Boolean(
    activeAssist && activeAssist.action !== 'optimize-code' && assistMarkdown.trim() && !isAssistStale &&
    (!activeAssist.diagram || (renderedDiagram === activeAssist.diagram.code &&
      !/^\s*(?:`{3,}|~{3,})/m.test(activeAssist.diagram.code)))
  );

  const section = isImprovement ? assistMarkdown : activeAssist ? "### " + activeAssist.title + "\n\n" + assistMarkdown : "";
  const appendedContent = [note.content, section].filter(Boolean).join("\n\n");
  const requiresSeparateNote = (note.format || "markdown") !== "markdown" ||
    hasOpenMarkdownFence(note.content || "") || appendedContent.length > 100000;
  const isMermaidSourceValid = !activeAssist?.diagram || !/^\s*(?:`{3,}|~{3,})/m.test(activeAssist.diagram.code);

  const saveAssistContent = async (nextContent: string) => {
    if (!activeAssist || isAssistStale || assistWriteInFlight.current) return;
    if (nextContent.length > 100000) {
      setAssistSaveError("Nội dung vượt giới hạn 100.000 ký tự. Hãy lưu vào ghi chú riêng.");
      return;
    }
    assistWriteInFlight.current = true;
    setAssistSaveError("");
    try {
      await updateNote.mutateAsync({
        id: note._id,
        data: { content: nextContent, expectedUpdatedAt: activeAssist.updatedAt },
      });
      setAssistResult(null);
    } catch (error) {
      setAssistSaveError(error instanceof Error ? error.message : "Không thể lưu kết quả AI.");
      void queryClient.invalidateQueries({ queryKey: [...NOTES_QUERY_KEY, note._id] });
    } finally {
      assistWriteInFlight.current = false;
    }
  };

  const handleAppendAssistToNote = () => {
    if (!activeAssist || !canSaveAssist || assistWriteInFlight.current) return;
    if (requiresSeparateNote) {
      if (section.length > 100000) {
        setAssistSaveError("Kết quả quá dài để lưu vào một ghi chú.");
        return;
      }
      const folder = typeof note.folderId === "object" ? note.folderId?._id : note.folderId;
      openCreateModal(folder || null, {
        title: activeAssist.title + " · " + note.title.slice(0, 150),
        content: section,
        format: "markdown",
      });
      return;
    }
    void saveAssistContent(appendedContent);
  };

  const linkRelatedNote = (source: AiNoteSource) => {
    const url = "/notes/" + source.id;
    const current = note.content || "";
    if (current.includes("](" + url + ")") || updateNote.isPending) return;
    const label = source.title.replace(/[\[\]\r\n]/g, " ");
    const content = [current, "Liên quan: [" + label + "](" + url + ")"].filter(Boolean).join("\n\n");
    if (content.length > 100000) {
      toast.error("Ghi chú đã gần giới hạn độ dài.");
      return;
    }
    updateNote.mutate({ id: note._id, data: { content, expectedUpdatedAt: note.updatedAt } });
  };

  const handleToggleCheckbox = (index: number, nextChecked: boolean) => {
    const updatedContent = toggleChecklistItem(
      note.content || "",
      index,
      nextChecked,
    );
    if (updatedContent === (note.content || "")) return;
    updateNote.mutate({
      id: note._id,
      data: { content: updatedContent, expectedUpdatedAt: navigator.onLine ? note.updatedAt : undefined },
    });
  };

  const handleWikiLinkClick = async (targetTitle: string) => {
    const clean = plainNoteTitle(targetTitle).trim();
    if (!clean) return;
    try {
      const res = await noteApi.getAll({ search: clean, limit: 15 });
      const exactMatch = res.notes.find(
        (n) => n.title.trim().toLowerCase() === clean.toLowerCase(),
      );
      if (exactMatch) {
        navigate(`/notes/${exactMatch._id}`);
        return;
      }
      const firstMatch = res.notes[0];
      if (
        firstMatch &&
        firstMatch.title.toLowerCase().includes(clean.toLowerCase())
      ) {
        navigate(`/notes/${firstMatch._id}`);
        return;
      }
    } catch {
      // Fallback to creating new note
    }
    const defaultFolder =
      typeof note.folderId === "object" && note.folderId
        ? note.folderId._id
        : (note.folderId as string | null);
    openCreateModal(defaultFolder || null, {
      title: clean,
      content: `# ${clean}\n\nLiên kết từ [[${note.title}]]\n`,
      format: "markdown",
    });
  };

  const handleSaveAsTemplate = async () => {
    await createTemplate.mutateAsync({
      name: note.title || "Mẫu mới",
      description: `Tạo từ ghi chú "${note.title}"`,
      format: note.format || "markdown",
      language: note.language || null,
      content: note.content || "",
      tags: note.tags || [],
    });
  };

  const hasCustomColor = Boolean(note.color);
  const noteFormat = note.format || "markdown";
  const comments = shareData?.comments || [];
  const openCommentsCount = comments.filter(
    (c) => !c.parentId && c.status !== "resolved",
  ).length;
  const isCommentsVisible = showCommentsPanel || comments.length > 0;
  const isTocSidebarVisible =
    !isCommentsVisible &&
    !viewSource &&
    tocItems.length > 0 &&
    showToc;

  const shareCommentItems: DonutMenuItem[] = [
    {
      id: "share-modal",
      label: shareData?.share?.isActive ? "Cài đặt chia sẻ" : "Chia sẻ công khai",
      shortLabel: "Chia sẻ",
      icon: Share2,
      active: Boolean(shareData?.share?.isActive),
      onSelect: () => setShowShareModal(true),
    },
    {
      id: "toggle-comments",
      label: `Bảng góp ý (${comments.filter((c) => !c.parentId).length})`,
      shortLabel: "Góp ý",
      icon: MessageSquare,
      active: isCommentsVisible,
      badge: openCommentsCount > 0 ? openCommentsCount : undefined,
      onSelect: () => setShowCommentsPanel((v) => !v),
    },
    {
      id: "pin-comment",
      label: isPinMode ? "Tắt ghim vị trí" : "Ghim vị trí góp ý",
      shortLabel: "Ghim điểm",
      icon: MapPin,
      active: isPinMode,
      disabled: viewSource || !note.content,
      onSelect: () => {
        setShowCommentsPanel(true);
        setIsPinMode((v) => !v);
      },
    },
    {
      id: "copy-content",
      label: "Sao chép nội dung",
      shortLabel: "Sao chép",
      icon: Copy,
      onSelect: handleCopyContent,
    },
  ];

  const hasCode = note.format === "code" || /^ {0,3}(?:`{3,}|~{3,})[a-z][\w+-]*/im.test(note.content || "");
  const aiAssistItems: DonutMenuItem[] = [
    {
      id: "ai-summarize",
      label: t("note.ai_summarize"),
      shortLabel: "Tóm tắt",
      icon: Bot,
      disabled: isSummarizing || !note.content?.trim(),
      onSelect: () => {
        setSummaryPreview(null);
        setSummaryError("");
        setSummaryNoteId(note._id);
      },
    },
    {
      id: "ai-chat-note",
      label: "Hỏi AI về ghi chú này",
      shortLabel: "Hỏi AI",
      icon: Bot,
      onSelect: () => openAiChat({ scope: "note", noteId: note._id,
        selection: usableExcerpt || undefined }),
    },
    {
      id: "ai-improve",
      label: "Gợi ý cải thiện ghi chú",
      shortLabel: "Cải thiện",
      icon: FileText,
      onSelect: () => handleAssist("improve-note", "Gợi ý cải thiện ghi chú"),
    },
    {
      id: "ai-explain",
      label: hasCode ? "Giải thích mã nguồn" : "Giải thích nội dung",
      shortLabel: "Giải thích",
      icon: Code2,
      onSelect: () => handleAssist("explain-code", hasCode ? "Giải thích mã nguồn" : "Giải thích nội dung"),
    },
    {
      id: "ai-optimize",
      label: "Tối ưu & Review Code",
      shortLabel: "Tối ưu",
      icon: CheckSquare,
      disabled: !hasCode && !usableExcerpt,
      onSelect: () => handleAssist("optimize-code", "Gợi ý tối ưu Code"),
    },
    {
      id: "ai-mermaid",
      label: "Chuyển thành sơ đồ Mermaid",
      shortLabel: "Sơ đồ",
      icon: GitBranch,
      onSelect: () => handleAssist("to-mermaid", "Sơ đồ Mermaid từ nội dung"),
    },
    {
      id: "ai-checklist",
      label: "Trích xuất Checklist",
      shortLabel: "Checklist",
      icon: FileText,
      onSelect: () => handleAssist("extract-checklist", "Checklist công việc"),
    },
  ];

  const readerDonutItems: DonutMenuItem[] = [
    ...(noteFormat !== "plain"
      ? [
          {
            id: "view-rendered",
            label: "Xem định dạng đẹp",
            shortLabel: "Định dạng",
            icon: Eye,
            active: !viewSource,
            onSelect: () => setViewSource(false),
          },
          {
            id: "view-source",
            label: "Xem mã nguồn",
            shortLabel: "Mã nguồn",
            icon: Code2,
            active: viewSource,
            onSelect: () => setViewSource(true),
          },
        ]
      : []),
    ...(!isCommentsVisible && tocItems.length > 0 && !viewSource
      ? [
          {
            id: "toggle-toc",
            label: showToc ? "Ẩn mục lục" : "Hiện mục lục",
            shortLabel: "Mục lục",
            icon: ListTree,
            active: showToc,
            onSelect: () => setShowToc((v) => !v),
          },
        ]
      : []),
    ...(note.content
      ? [
          {
            id: "zen-mode",
            label: "Đọc tập trung (Zen)",
            shortLabel: "Zen Mode",
            icon: Focus,
            active: isZenMode,
            onSelect: () => setIsZenMode(true),
          },
        ]
      : []),
    ...(!isCommentsVisible
      ? [
          {
            id: "wide-mode",
            label: wideMode ? "Thu gọn khung đọc" : "Mở rộng khung đọc",
            shortLabel: wideMode ? "Vừa mắt" : "Mở rộng",
            icon: wideMode ? Minimize2 : Maximize2,
            active: wideMode,
            onSelect: () => setWideMode((v) => !v),
          },
        ]
      : []),
  ];

  return (
    <div
      className={cn(
        "mx-auto space-y-6 animate-animal-fade-in motion-reduce:animate-none transition-[max-width] duration-200 motion-reduce:transition-none",
        isCommentsVisible
          ? "max-w-7xl"
          : wideMode || isTocSidebarVisible
            ? "max-w-6xl"
            : "max-w-4xl",
      )}
    >
      <ShareNoteModal
        noteId={note._id}
        noteTitle={note.title}
        open={showShareModal}
        onOpenChange={setShowShareModal}
      />
      <RevisionHistoryModal
        key={note._id}
        note={note}
        open={showRevisionsModal}
        onOpenChange={setShowRevisionsModal}
      />
      {isZenMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chế độ đọc tập trung"
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[var(--animal-bg-base)]/98 p-4 sm:p-8"
        >
          <div className="max-w-3xl mx-auto space-y-6 pb-16">
            <div className="flex items-center justify-between gap-3 sticky top-0 z-10 py-2 bg-[var(--animal-bg-base)]/90 backdrop-blur-sm border-b border-[var(--animal-border-subtle)]">
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--animal-text)] truncate">
                {note.title}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsZenMode(false)}
                className="gap-1.5 shrink-0"
              >
                <X className="h-4 w-4" />
                <span>Thoát Zen (Esc)</span>
              </Button>
            </div>
            <article
              className={cn(
                "rounded-[24px] border-[1.5px] border-[var(--animal-border)]/70 bg-card p-6 sm:p-10 note-content",
                hasCustomColor && "border-[#4a3520]/15",
              )}
              style={note.color ? { backgroundColor: note.color } : undefined}
            >
              <NoteRenderer
                content={note.content || ""}
                format={noteFormat}
                language={note.language}
                hasCustomColor={hasCustomColor}
                onToggleCheckbox={handleToggleCheckbox}
                onWikiLinkClick={handleWikiLinkClick}
              />
            </article>
          </div>
        </div>
      )}
      {/* Delete confirmation dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa ghi chú?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn chuyển "{note.title}" vào thùng rác?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="mb-4 gap-1.5 -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("common.back")}
        </Button>

        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2.5">
              {note.isPinned && (
                <div
                  aria-label="Đã ghim"
                  className="p-1.5 rounded-full bg-[var(--animal-primary)] mt-1 shrink-0"
                >
                  <Pin className="h-4 w-4 text-white fill-current" />
                </div>
              )}
              <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)] break-words">
                {note.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs sm:text-sm text-[var(--animal-text-muted)]">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {t("note.created_at")} {formatSmartDate(note.createdAt)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {t("note.updated_at")} {formatSmartDate(note.updatedAt)}
              </span>
            </div>
          </div>

          {/* Primary Actions + Donut Controls */}
          <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => openEditModal(note)}
              className="gap-1.5 px-3 whitespace-nowrap shrink-0"
            >
              <Edit className="h-4 w-4 shrink-0" />
              <span>{t("note.edit")}</span>
            </Button>

            <DonutMenu
              items={shareCommentItems}
              title="Chia sẻ & Góp ý"
              triggerIcon={shareData?.share?.isActive ? Share2 : MessageSquare}
              triggerLabel={
                shareData?.share?.isActive ? "Đang chia sẻ" : "Chia sẻ"
              }
              badgeCount={openCommentsCount}
              ariaLabel="Chia sẻ & Góp ý — nhấn giữ hoặc rê chuột để mở vòng chọn"
              triggerVariant={
                shareData?.share?.isActive || isCommentsVisible
                  ? "secondary"
                  : "outline"
              }
              triggerSize="sm"
              triggerClassName="px-2.5 sm:px-3"
            />

            {settings.aiEnabled && (
              <DonutMenu
                items={aiAssistItems}
                title="Trợ lý AI"
                triggerIcon={Bot}
                triggerLabel="AI"
                labelBreakpoint="always"
                disabled={isSummarizing || isAssisting}
                ariaLabel="Trợ lý AI"
                triggerVariant="secondary"
                triggerSize="sm"
                triggerClassName="min-h-11 px-2.5 sm:min-h-9 sm:px-3"
              />
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon-sm"
                  aria-label="Thêm thao tác ghi chú"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => togglePin.mutate(note._id)}>
                  <Pin className="h-4 w-4 mr-2" />
                  {note.isPinned ? t("note.unpin") : t("note.pin")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => toggleArchive.mutate(note._id)}
                >
                  <Archive className="h-4 w-4 mr-2" />
                  {note.isArchived ? t("note.unarchive") : t("note.archive")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShowRevisionsModal(true)}>
                  <History className="h-4 w-4 mr-2" />
                  Lịch sử phiên bản
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleSaveAsTemplate}>
                  <BookmarkPlus className="h-4 w-4 mr-2" />
                  Lưu thành mẫu
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleCopyContent}>
                  <Copy className="h-4 w-4 mr-2" />
                  Sao chép nội dung
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportAsTxt(note)}>
                  <Download className="h-4 w-4 mr-2" />
                  Tải TXT
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportAsMd(note)}>
                  <Download className="h-4 w-4 mr-2" />
                  Tải Markdown
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    exportAsHtml(note, articleRef.current?.innerHTML)
                  }
                >
                  <FileCode2 className="h-4 w-4 mr-2" />
                  Xuất HTML
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    exportAsPdf(note, articleRef.current?.innerHTML)
                  }
                >
                  <Printer className="h-4 w-4 mr-2" />
                  In / Xuất PDF
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-[var(--animal-error)] focus:text-[var(--animal-error)] focus:bg-[var(--animal-error)]/10"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t("note.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Tags & Folder */}
      {(note.folderId || note.tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {note.folderId && typeof note.folderId === "object" && (
            <Link to={`/folder/${note.folderId._id}`}>
              <Badge
                variant="outline"
                className="gap-1.5 py-1 hover:bg-[var(--animal-bg-secondary)]"
                style={{
                  borderColor: note.folderId.color,
                  color: note.folderId.color,
                }}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {note.folderId.name}
              </Badge>
            </Link>
          )}
          {note.tags.map((tag) => (
            <Link key={tag} to={`/tag/${encodeURIComponent(tag)}`}>
              <Badge
                variant="secondary"
                className="gap-1 hover:border-[var(--animal-border-hover)]"
              >
                <Tag className="h-3 w-3" />
                {tag}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      {/* AI Summary */}
      {note.summary?.trim() && (
        <div className="rounded-[20px] border-[1.5px] border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)] p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-2 font-bold text-sm text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]">
            <Bot className="h-4 w-4" />
            {t("note.ai_summary")}
          </div>
          <NoteRenderer content={note.summary} format="markdown" className="min-w-0 [overflow-wrap:anywhere]" />
        </div>
      )}

      <Dialog open={summaryNoteId === note._id} onOpenChange={(open) => {
        if (!open && !isSavingSummary) setSummaryNoteId(null);
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Tóm tắt ghi chú</DialogTitle>
            <DialogDescription>Chọn kiểu tóm tắt và xem trước trước khi lưu.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid min-w-40 flex-1 gap-1 text-sm">
              Kiểu tóm tắt
              <select className="rounded-xl border bg-background p-2" value={summaryMode}
                disabled={isSummarizing || isSavingSummary}
                onChange={(event) => {
                  setSummaryMode(event.currentTarget.value);
                  setSummaryPreview(null);
                }}>
                <option value="brief">Ngắn</option>
                <option value="detailed">Chi tiết</option>
                <option value="tasks">Việc cần làm</option>
              </select>
            </label>
            <Button onClick={handleSummarize} disabled={isSummarizing || isSavingSummary}>
              {isSummarizing ? "Đang tóm tắt…" : preview ? "Tạo lại" : "Tạo tóm tắt"}
            </Button>
          </div>
          {isSummarizing && <AiTaskStatus label="AI đang tóm tắt ghi chú…" />}
          {summaryError && <p role="alert" className="text-sm text-destructive">{summaryError}</p>}
          {preview && (
            <>
              <div className="max-h-[45dvh] overflow-auto rounded-xl border p-3">
                <NoteRenderer content={preview.summary} format="markdown" />
              </div>
              {!canSaveSummary && <p role="status" className="text-sm">Ghi chú đã đổi. Hãy tạo lại tóm tắt.</p>}
              {preview.tags.some((tag) => !note.tags.includes(tag)) && (
                <p className="break-words text-sm">Thẻ gợi ý · {preview.tags.filter((tag) => !note.tags.includes(tag)).join(", ")}</p>
              )}
              <DialogFooter>
                {note.tags.length < 10 && preview.tags.some((tag) => !note.tags.includes(tag)) && (
                  <Button variant="outline" disabled={!canSaveSummary || isSavingSummary}
                    onClick={() => void handleSaveSummary(true)}>Thêm thẻ gợi ý</Button>
                )}
                <Button disabled={!canSaveSummary || isSavingSummary}
                  onClick={() => void handleSaveSummary(false)}>Lưu tóm tắt</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {settings.aiEnabled && usableExcerpt && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          <p className="min-w-0 flex-1 truncate">Đoạn được chọn · {usableExcerpt}</p>
          <Button size="sm" variant="outline" onClick={() => openAiChat({
            scope: "note", noteId: note._id, selection: usableExcerpt,
          })}>Hỏi AI về đoạn này</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedExcerpt("")}>Bỏ chọn</Button>
        </div>
      )}

      {pendingAssist?.noteId === note._id && (
        <AiTaskStatus
          label={pendingAssist.action === "improve-note" ? "AI đang chuẩn bị nội dung cải thiện…" : "AI đang xử lý · " + pendingAssist.label}
          detail={pendingAssist.action === "improve-note" ? "AI đọc các liên kết công khai trong phần nguồn đã chọn (nếu có)." : undefined}
        />
      )}

      {/* AI Assist Result Card */}
      {activeAssist && (
        <div className="min-w-0 rounded-[20px] border-[1.5px] border-[var(--animal-primary)]/45 bg-[var(--animal-bg-content)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 min-w-0 font-extrabold text-sm text-[var(--animal-text)]">
              <Bot className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
              <span className="[overflow-wrap:anywhere]">{activeAssist.title}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label="Sao chép kết quả AI"
                disabled={!(assistMarkdown || activeAssist.content)}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(assistMarkdown || activeAssist.content);
                    toast.success("Đã sao chép kết quả AI");
                  } catch {
                    toast.error("Không thể sao chép kết quả AI");
                  }
                }}
                className="h-11 px-3 sm:h-9"
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                <span>Sao chép</span>
              </Button>
              {activeAssist.action !== "optimize-code" && (!isImprovement || Boolean(assistMarkdown.trim())) && (
              <Button
                type="button"
                size="sm"
                onClick={handleAppendAssistToNote}
                disabled={!canSaveAssist || updateNote.isPending || isAssisting}
                className="min-h-11 gap-1 whitespace-normal sm:min-h-9"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>{updateNote.isPending ? "Đang lưu…" : !requiresSeparateNote ? (isImprovement ? "Chèn nội dung và lưu" : "Chèn và lưu") : "Lưu thành ghi chú Markdown"}</span>
              </Button>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Đóng kết quả AI"
                className="h-11 w-11 sm:h-9 sm:w-9"
                disabled={updateNote.isPending}
                onClick={() => setAssistResult(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {activeAssist.truncated && <p className="text-sm">AI đã đọc 14.000 ký tự đầu của nguồn.</p>}
          {isAssistStale && <p role="status" className="text-sm">Ghi chú đã thay đổi. Hãy chạy lại tác vụ trước khi chèn.</p>}
          {assistSaveError && <p role="alert" className="text-sm text-destructive">{assistSaveError}</p>}
          {activeAssist.diagram ? (
            <>
              <div className="flex flex-wrap items-end gap-2">
                <label className="grid min-w-40 flex-1 gap-1 text-sm">
                  Loại sơ đồ
                  <select value={diagramType} onChange={(event) => setDiagramType(event.currentTarget.value)}
                    disabled={isAssisting || updateNote.isPending} className="rounded-xl border bg-background p-2">
                    <option value="auto">Tự chọn</option>
                    <option value="flowchart">Luồng xử lý</option>
                    <option value="sequence">Trình tự</option>
                    <option value="er">Quan hệ dữ liệu</option>
                  </select>
                </label>
                <Button variant="outline" disabled={isAssisting || updateNote.isPending}
                  onClick={() => void handleAssist("to-mermaid", activeAssist.title)}>Tạo lại sơ đồ</Button>
              </div>
              <label className="block text-sm font-semibold" htmlFor="ai-mermaid-source">Mã Mermaid</label>
              <textarea
                id="ai-mermaid-source"
                value={activeAssist.diagram.code}
                spellCheck={false}
                maxLength={20000}
                disabled={updateNote.isPending}
                onChange={(event) => {
                  const code = event.currentTarget.value;
                  setRenderedDiagram(null);
                  setAssistResult({ ...activeAssist, diagram: { code, caption: activeAssist.diagram!.caption } });
                }}
                className="min-h-28 w-full rounded-xl border border-input bg-background p-3 font-mono text-sm"
              />
              <MermaidBlock code={activeAssist.diagram.code} onRendered={onDiagramRendered} />
              {activeAssist.diagram.caption && <p className="text-sm">{activeAssist.diagram.caption}</p>}
              {!isMermaidSourceValid && <p role="alert" className="text-sm">Chỉ để mã Mermaid thuần trong ô chỉnh sửa.</p>}
              {requiresSeparateNote && (
                <p className="text-sm">Lưu sơ đồ vào một ghi chú Markdown riêng để giữ định dạng của ghi chú đang mở.</p>
              )}
            </>
          ) : activeAssist.items ? (
            activeAssist.items.length ? (
              <ul className="space-y-2">
                {activeAssist.items.map((item) => (
                  <li key={item}>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" disabled={updateNote.isPending} checked={selectedTasks.includes(item)}
                        onChange={(event) => {
                          const checked = event.currentTarget.checked;
                          setSelectedTasks((current) => activeAssist.items!.filter((task) =>
                            task === item ? checked : current.includes(task)));
                        }} />
                      <span>{item}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm">Nội dung này chưa có việc cần làm rõ ràng.</p>
          ) : isImprovement ? (
            <>
              {activeAssist.content && <p role="status" className="text-sm">{activeAssist.content}</p>}
              {assistMarkdown ? (
                <div className="rounded-xl border p-3">
                  <p className="text-sm font-semibold">Nội dung sẽ chèn</p>
                  <NoteRenderer content={assistMarkdown} format="markdown" />
                </div>
              ) : !activeAssist.replacements?.length && !activeAssist.content && (
                <p className="text-sm">Chưa có nội dung cụ thể để thêm vào ghi chú.</p>
              )}
            </>
          ) : <NoteRenderer content={activeAssist.content} format="markdown" className="min-w-0 [overflow-wrap:anywhere]" />}
          {activeAssist.replacements?.map((proposal, index) => {
            const start = note.content.indexOf(proposal.quote);
            if (start < 0 || note.content.indexOf(proposal.quote, start + 1) >= 0) return null;
            return (
              <details key={index} className="rounded-xl border p-3">
                <summary className="cursor-pointer text-sm font-semibold">Xem thay đổi · {proposal.label}</summary>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0"><p className="font-semibold">Đoạn gốc</p>
                    <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{proposal.quote}</pre></div>
                  <div className="min-w-0"><p className="font-semibold">Đề xuất</p>
                    <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{proposal.replacement}</pre></div>
                </div>
                <Button type="button" size="sm" className="mt-2" disabled={isAssistStale || updateNote.isPending}
                  onClick={() => void saveAssistContent(
                    note.content.slice(0, start) + proposal.replacement + note.content.slice(start + proposal.quote.length),
                  )}>Thay đoạn và lưu</Button>
              </details>
            );
          })}
        </div>
      )}

      {/* Reader mode & display bar */}
      <div className="flex flex-nowrap items-center justify-between gap-2 rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/55 px-3 sm:px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-[var(--animal-text-body)]">
          {noteFormat === "code" ? (
            <>
              <Code2 className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
              <span className="truncate">Code • {getLanguageLabel(note.language)}</span>
            </>
          ) : noteFormat === "plain" ? (
            <>
              <FileText className="h-4 w-4 text-[var(--animal-text-muted)] shrink-0" />
              <span className="truncate">Văn bản thuần</span>
            </>
          ) : (
            <>
              <FileText className="h-4 w-4 text-[var(--animal-primary)] shrink-0" />
              <span className="truncate">Markdown &amp; Sơ đồ</span>
            </>
          )}
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
          {isCommentsVisible && !viewSource && Boolean(note.content) && (
            <button
              type="button"
              onClick={() => setIsPinMode((v) => !v)}
              aria-pressed={isPinMode}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 sm:px-3 py-1 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                isPinMode
                  ? "bg-[var(--animal-primary)] text-white border-transparent"
                  : "border-[var(--animal-border-subtle)] bg-card text-[var(--animal-text-body)] hover:border-[var(--animal-border-hover)]",
              )}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{isPinMode ? "Đang ghim..." : "Ghim vị trí"}</span>
            </button>
          )}

          {/* Mobile & Tablet: single Donut for all Reader options */}
          {readerDonutItems.length > 0 && (
            <div className="lg:hidden">
              <DonutMenu
                items={readerDonutItems}
                title="Chế độ đọc"
                triggerIcon={SlidersHorizontal}
                triggerLabel="Hiển thị"
                labelBreakpoint="md"
                ariaLabel="Mở vòng chọn chế độ đọc (định dạng, mã nguồn, mục lục, Zen)"
                triggerVariant="outline"
                triggerSize="sm"
                triggerClassName="h-8 px-2.5"
              />
            </div>
          )}

          {/* Desktop: direct quick controls */}
          <div className="hidden lg:flex flex-nowrap items-center gap-1.5">
            {noteFormat !== "plain" && (
              <div className="inline-flex rounded-full border border-[var(--animal-border-subtle)] bg-card p-0.5">
                <button
                  type="button"
                  onClick={() => setViewSource(false)}
                  aria-pressed={!viewSource}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                    !viewSource
                      ? "bg-[var(--animal-primary)] text-white"
                      : "text-[var(--animal-text-body)] hover:text-[var(--animal-text)]",
                  )}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Định dạng</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewSource(true)}
                  aria-pressed={viewSource}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                    viewSource
                      ? "bg-[var(--animal-primary)] text-white"
                      : "text-[var(--animal-text-body)] hover:text-[var(--animal-text)]",
                  )}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Mã nguồn</span>
                </button>
              </div>
            )}

            {!isCommentsVisible && tocItems.length > 0 && !viewSource && (
              <button
                type="button"
                onClick={() => setShowToc((v) => !v)}
                aria-pressed={showToc}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                  showToc
                    ? "bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] border-[var(--animal-primary)]/40"
                    : "border-[var(--animal-border-subtle)] bg-card text-[var(--animal-text-body)] hover:border-[var(--animal-border-hover)]",
                )}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>Mục lục</span>
              </button>
            )}

            {Boolean(note.content) && (
              <button
                type="button"
                onClick={() => setIsZenMode(true)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--animal-border-subtle)] bg-card px-3 py-1 text-xs font-bold text-[var(--animal-text-body)] hover:border-[var(--animal-border-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
              >
                <Focus className="h-3.5 w-3.5" />
                <span>Đọc tập trung</span>
              </button>
            )}

            {!isCommentsVisible && (
              <button
                type="button"
                onClick={() => setWideMode((v) => !v)}
                aria-pressed={wideMode}
                title={wideMode ? "Thu gọn khung đọc" : "Mở rộng khung đọc"}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--animal-border-subtle)] bg-card px-3 py-1 text-xs font-bold text-[var(--animal-text-body)] hover:border-[var(--animal-border-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]"
              >
                {wideMode ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Vừa mắt</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Mở rộng</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content + Optional TOC / Comments Grid */}
      <div
        className={cn(
          isCommentsVisible &&
            "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start",
          isTocSidebarVisible &&
            "grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start",
        )}
      >
        {isTocSidebarVisible && (
          <div className="lg:sticky lg:top-20 order-first">
            <NoteToc items={tocItems} />
          </div>
        )}

        <article
          ref={articleRef}
          onPointerUp={() => {
            const selection = window.getSelection();
            const article = articleRef.current;
            setSelectedExcerpt(
              selection?.anchorNode && selection.focusNode &&
              article?.contains(selection.anchorNode) && article.contains(selection.focusNode)
                ? selection.toString().trim().slice(0, 6000) : "",
            );
          }}
          className={cn(
            "rounded-[24px] border-[1.5px] border-[var(--animal-border)]/70 bg-card p-5 sm:p-8 min-h-[300px] note-content",
            hasCustomColor && "border-[#4a3520]/15",
          )}
          style={note.color ? { backgroundColor: note.color } : undefined}
        >
          {note.content ? (
            viewSource ? (
              <pre
                className={cn(
                  "whitespace-pre-wrap font-mono text-xs sm:text-sm leading-relaxed bg-transparent p-0 overflow-visible break-words",
                  hasCustomColor
                    ? "text-[#4a3520]"
                    : "text-[var(--animal-text-body)]",
                )}
              >
                {linkifyText(note.content)}
              </pre>
            ) : isCommentsVisible ? (
              <AnchoredNoteViewer
                content={note.content}
                format={noteFormat}
                language={note.language}
                hasCustomColor={hasCustomColor}
                comments={comments}
                canComment
                isPinMode={isPinMode}
                activeCommentId={activeCommentId}
                pendingAnchor={pendingAnchor}
                onSelectAnchor={(anchor) => {
                  setPendingAnchor(anchor);
                  setIsPinMode(false);
                }}
                onSelectComment={(cid) => setActiveCommentId(cid)}
                onToggleCheckbox={handleToggleCheckbox}
                onWikiLinkClick={handleWikiLinkClick}
              />
            ) : (
              <NoteRenderer
                content={note.content}
                format={noteFormat}
                language={note.language}
                hasCustomColor={hasCustomColor}
                onToggleCheckbox={handleToggleCheckbox}
                onWikiLinkClick={handleWikiLinkClick}
              />
            )
          ) : (
            <p
              className={cn(
                "italic text-sm",
                hasCustomColor
                  ? "text-[#735b42]"
                  : "text-[var(--animal-text-muted)]",
              )}
            >
              {t("note.no_content")}
            </p>
          )}
        </article>

        {isCommentsVisible && (
          <div className="lg:sticky lg:top-20">
            <CommentPanel
              key={note._id}
              mode="owner"
              comments={comments}
              ratingSummary={shareData?.ratingSummary}
              reactions={shareData?.share?.reactions}
              allowReactions={shareData?.share?.allowReactions}
              allowRating={false}
              canComment
              activeCommentId={activeCommentId}
              pendingAnchor={pendingAnchor}
              onClearPendingAnchor={() => setPendingAnchor(null)}
              onSelectComment={(cid) => setActiveCommentId(cid)}
              onSubmitComment={async (p) => {
                await createOwnerComment.mutateAsync({
                  content: p.content,
                  parentId: p.parentId,
                  anchor: p.anchor,
                });
                toast.success("Đã đăng phản hồi");
              }}
              onUpdateStatus={(cid, status) =>
                updateCommentStatus.mutate({ commentId: cid, status })
              }
              onDeleteComment={(cid) => deleteOwnerComment.mutate(cid)}
              onAiSummarizeComments={
                settings.aiEnabled
                  ? (scope) => aiApi.summarizeComments(note._id, scope)
                  : undefined
              }
            />
          </div>
        )}
      </div>

      {settings.aiEnabled && (
        <section className="space-y-2">
          <Button type="button" variant="outline" disabled={isFindingRelated}
            onClick={() => void findRelatedNotes()}>
            {isFindingRelated ? "Đang tìm…" : "Tìm ghi chú liên quan"}
          </Button>
          {related?.noteId === note._id && (
            <>
              {!related.semanticAvailable && <p className="text-sm">Đang dùng kết quả từ khóa.</p>}
              {related.sources.length ? (
                <ul className="space-y-2">
                  {related.sources.map((source) => (
                    <li key={source.id} className="rounded-xl border p-3">
                      <button type="button" className="font-semibold underline"
                        onClick={() => navigate("/notes/" + source.id)}>{source.title}</button>
                      <p className="text-xs">{source.match === "keyword" ? "Khớp từ khóa" : "Tương đồng nội dung"}</p>
                      <p className="line-clamp-2 text-sm">{source.snippet}</p>
                      {(note.format || "markdown") === "markdown" && !hasOpenMarkdownFence(note.content || "") && (
                        <Button type="button" size="sm" variant="ghost"
                          disabled={updateNote.isPending || note.content?.includes("](/notes/" + source.id + ")")}
                          onClick={() => linkRelatedNote(source)}>Chèn liên kết</Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm">Chưa tìm thấy ghi chú liên quan.</p>}
            </>
          )}
        </section>
      )}

      {/* Backlinks pointing to this note via [[Wiki-link]] */}
      {backlinks.length > 0 && (
        <section
          aria-label="Liên kết trỏ tới ghi chú này"
          className="rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)] bg-card p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center gap-2 font-extrabold text-sm text-[var(--animal-text)]">
            <Link2 className="h-4 w-4 text-[var(--animal-primary)]" />
            <span className="tabular-nums">
              Liên kết trỏ tới đây ({backlinks.length})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {backlinks.map((bl) => (
              <Link
                key={bl._id}
                to={`/notes/${bl._id}`}
                className="flex items-center justify-between gap-2 rounded-[14px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/45 px-3 py-2 text-xs font-bold text-[var(--animal-text)] hover:border-[var(--animal-border-hover)] transition-colors"
              >
                <span className="truncate">{bl.title}</span>
                {bl.folderId && typeof bl.folderId === "object" && (
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-card shrink-0"
                    style={{ color: bl.folderId.color }}
                  >
                    {bl.folderId.name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
