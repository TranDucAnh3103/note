import { useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Hash,
  Plus,
  Bot,
  FileText,
  Check,
  FolderOpen,
  ChevronDown,
  Code2,
  Eye,
  Pencil,
  Columns2,
  Bold,
  Italic,
  Heading2,
  Code,
  FileCode2,
  Sigma,
  GitBranch,
  CheckSquare,
  Table,
  Quote,
  Link2,
  FolderPlus,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import {
  Button,
  DonutMenu,
  Input,
  Select,
  Badge,
  Label,
  type DonutMenuItem,
} from "@/components/ui";
import DonutColorPicker from "./DonutColorPicker";
import NoteRenderer from "./NoteRenderer";
import AiTaskStatus from "./AiTaskStatus";
import {
  useNoteModalStore,
  useNotes,
  useFolders,
  useCreateFolder,
  useCreateNote,
  useUpdateNote,
  useTags,
  NOTES_QUERY_KEY,
  TAGS_QUERY_KEY,
  FOLDERS_QUERY_KEY,
  NOTE_STATS_QUERY_KEY,
} from "@/hooks";
import { noteApi } from "@/api/notes";
import { aiApi } from "@/api/ai";
import { cn } from "@/lib/utils";
import { CODE_LANGUAGES } from "@/utils/markdown";
import { useSettingsStore } from "@/store/settingsStore";
import type { AiMetadataSuggestion, NoteFormat } from "@/types";

const noteSchema = z.object({
  title: z.string().trim().min(1, "Vui lòng nhập tiêu đề").max(200),
  content: z.string().max(100000, "Ghi chú tối đa 100.000 ký tự").optional(),
  format: z.enum(["markdown", "code", "plain"]).default("markdown"),
  language: z.string().nullable().optional(),
  folderId: z.string().nullable().optional(),
  tags: z.array(z.string()).max(10).optional(),
  color: z.string().nullable().optional(),
});

type NoteFormData = z.infer<typeof noteSchema>;
type EditorMode = "write" | "preview" | "split";

function splitChangedLines(original: string, formatted: string) {
  const before = original.split("\n");
  const after = formatted.split("\n");
  let leading = 0;
  while (leading < Math.min(before.length, after.length) && before[leading] === after[leading]) leading += 1;
  let trailing = 0;
  while (trailing < Math.min(before.length, after.length) - leading &&
    before[before.length - trailing - 1] === after[after.length - trailing - 1]) trailing += 1;
  const split = (lines: string[]) => [
    lines.slice(0, leading).join("\n") + (leading ? "\n" : ""),
    lines.slice(leading, lines.length - trailing).join("\n"),
    (trailing ? "\n" : "") + lines.slice(lines.length - trailing).join("\n"),
  ];
  return { before: split(before), after: split(after) };
}

function preservedMarkdown(source: string, result: string): boolean {
  const tokens = /^(?:`{3,}|~{3,})[^\n]*\n[\s\S]*?^ *(?:`{3,}|~{3,})[^\n]*$|`[^`\n]+`|\$\$[\s\S]*?\$\$|\$[^\n$]+\$|\[\[[^\n]+?\]\]|\[[^\]\n]+\]\([^\n]+?\)|^\s*\|[^\n]+\|[ \t]*$/gm;
  let cursor = 0;
  for (const match of source.matchAll(tokens)) {
    const offset = result.indexOf(match[0], cursor);
    if (offset === -1) return false;
    cursor = offset + match[0].length;
  }
  return true;
}

export default function NoteModal() {
  const queryClient = useQueryClient();
  const { isOpen, mode, note, folderId, draft, closeModal } =
    useNoteModalStore();
  const { data: recentNotesData } = useNotes({ limit: 50 });
  const { data: folders } = useFolders();
  const { data: existingTags } = useTags();
  const { settings } = useSettingsStore();
  const createFolder = useCreateFolder();
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();

  const [tagInput, setTagInput] = useState("");
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [isFormatting, setIsFormatting] = useState(false);
  const [formatPreview, setFormatPreview] = useState<{
    original: string;
    formatted: string;
    format: NoteFormat;
    start: number;
    end: number;
  } | null>(null);
  const formatRequestRef = useRef<AbortController | null>(null);
  const metadataRequestRef = useRef<AbortController | null>(null);
  const saveVersion = useRef<string | undefined>(undefined);
  const saveLock = useRef(false);
  const editorSession = useRef(0);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isSuggestingMeta, setIsSuggestingMeta] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<AiMetadataSuggestion | null>(
    null,
  );
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>("write");
  const [activeOptionPanel, setActiveOptionPanel] = useState<
    "folder" | "tags" | null
  >(null);
  const [wikiMatch, setWikiMatch] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<NoteFormData>({
    resolver: zodResolver(noteSchema),
    defaultValues: {
      title: "",
      content: "",
      format: "markdown",
      language: null,
      folderId: null,
      tags: [],
      color: null,
    },
  });

  const contentField = register("content");
  const rawWatchedTags = watch("tags");
  const watchedTags = useMemo(() => rawWatchedTags || [], [rawWatchedTags]);
  const watchedColor = watch("color");
  const watchedContent = watch("content") || "";
  const watchedTitle = watch("title") || "";
  const watchedFolderId = watch("folderId");
  const watchedFormat = (watch("format") || "markdown") as NoteFormat;
  const watchedLanguage = watch("language") || "";

  const contentStats = useMemo(() => {
    const chars = watchedContent.length;
    const words = watchedContent.trim()
      ? watchedContent.trim().split(/\s+/).length
      : 0;
    const lines = watchedContent ? watchedContent.split("\n").length : 0;
    return { chars, words, lines };
  }, [watchedContent]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  // Safe auto-save when dirty in edit mode
  useEffect(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    if (
      !isOpen ||
      mode !== "edit" ||
      !note ||
      !settings.autoSave ||
      !isDirty || isSubmitting || saveError !== ""
    ) {
      return;
    }

    const delay = Math.max(30000, settings.autoSaveDelay || 30000);
    autoSaveTimerRef.current = setTimeout(async () => {
      const current = noteSchema.safeParse(getValues());
      if (!current.success || saveLock.current || !navigator.onLine) return;
      const session = editorSession.current;
      saveLock.current = true;
      setIsAutoSaving(true);
      try {
        const saved = await noteApi.update(note._id, {
          expectedUpdatedAt: saveVersion.current,
          title: current.data.title,
          content: current.data.content,
          format: current.data.format,
          language: current.data.format === "code" ? current.data.language || null : null,
          folderId: current.data.folderId || null,
          tags: current.data.tags,
          color: current.data.color || undefined,
        });
        if (session !== editorSession.current) return;
        saveVersion.current = saved.updatedAt;
        const latest = noteSchema.safeParse(getValues());
        if (latest.success && JSON.stringify(latest.data) === JSON.stringify(current.data)) {
          reset(current.data, { keepValues: true });
        }
        queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: NOTE_STATS_QUERY_KEY });
        const now = new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        });
        setAutoSaveLabel(`Đã tự động lưu lúc ${now}`);
      } catch (error) {
        if (session === editorSession.current) {
          setAutoSaveLabel(null);
          setSaveError(error instanceof Error ? error.message : "Không thể tự động lưu bản nháp.");
        }
      } finally {
        saveLock.current = false;
        if (session === editorSession.current) setIsAutoSaving(false);
      }
    }, delay);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [
    isOpen,
    mode,
    note,
    settings.autoSave,
    settings.autoSaveDelay,
    isDirty,
    isSubmitting,
    saveError,
    watchedTitle,
    watchedContent,
    watchedFormat,
    watchedLanguage,
    watchedFolderId,
    watchedTags,
    watchedColor,
    getValues,
    reset,
    queryClient,
  ]);

  const tagSuggestions = useMemo(() => {
    if (!tagInput.trim() || !existingTags) return [];
    const needle = tagInput.toLowerCase();
    return existingTags
      .filter(
        (tag) =>
          tag.toLowerCase().includes(needle) && !watchedTags.includes(tag),
      )
      .slice(0, 5);
  }, [tagInput, existingTags, watchedTags]);

  const wikiSuggestions = useMemo(() => {
    if (!wikiMatch || watchedFormat !== "markdown") return [];
    const notesPool = recentNotesData?.notes || [];
    const q = wikiMatch.query.trim().toLowerCase();
    return notesPool
      .filter((n) => n._id !== note?._id && (!q || n.title.toLowerCase().includes(q)))
      .slice(0, 5);
  }, [wikiMatch, watchedFormat, recentNotesData?.notes, note?._id]);

  const updateWikiTrigger = (textarea: HTMLTextAreaElement) => {
    if (watchedFormat !== "markdown") {
      setWikiMatch(null);
      return;
    }
    const cursorPos = textarea.selectionStart ?? 0;
    const beforeCursor = textarea.value.slice(0, cursorPos);
    const match = beforeCursor.match(/\[\[([^\]\n[]*)$/);
    if (match && match.index !== undefined) {
      setWikiMatch({
        start: match.index,
        end: cursorPos,
        query: match[1] || "",
      });
    } else {
      setWikiMatch(null);
    }
  };

  const insertWikiLinkSuggestion = (targetTitle: string) => {
    if (!wikiMatch) return;
    const current = getValues("content") || "";
    const replacement = `[[${targetTitle}]]`;
    const nextValue =
      current.slice(0, wikiMatch.start) +
      replacement +
      current.slice(wikiMatch.end);
    const nextCursor = wikiMatch.start + replacement.length;
    setValue("content", nextValue, { shouldDirty: true });
    setWikiMatch(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  useEffect(() => {
    editorSession.current += 1;
    saveVersion.current = note?.updatedAt;
    setFormatPreview(null);
    setIsFormatting(false);
    setIsSuggestingMeta(false);
    setIsAutoSaving(false);
    setSaveError("");
    if (isOpen) {
      setAutoSaveLabel(null);
      setAiSuggestion(null);
      setTagInput("");
      setShowTagSuggestions(false);
      setActiveOptionPanel(null);
      setWikiMatch(null);
      setEditorMode("write");
      if (mode === "edit" && note) {
        reset({
          title: note.title,
          content: note.content,
          format: note.format || "markdown",
          language: note.language || "typescript",
          folderId:
            typeof note.folderId === "object"
              ? note.folderId?._id || ""
              : note.folderId || "",
          tags: note.tags,
          color: note.color,
        });
      } else {
        reset({
          title: draft?.title || "",
          content: draft?.content || "",
          format: draft?.format || "markdown",
          language: draft?.language || "typescript",
          folderId: folderId || "",
          tags: draft?.tags || [],
          color: null,
        });
      }
    }
    return () => {
      formatRequestRef.current?.abort();
      formatRequestRef.current = null;
      metadataRequestRef.current?.abort();
      metadataRequestRef.current = null;
      editorSession.current += 1;
    };
  }, [isOpen, mode, note, folderId, draft, reset]);

  const onSubmit = async (data: NoteFormData) => {
    if (saveLock.current) return;
    saveLock.current = true;
    const session = editorSession.current;
    setSaveError("");
    try {
      const payload = {
        ...data,
        language: data.format === "code" ? data.language || "typescript" : null,
        folderId: data.folderId || null,
        color: data.color || undefined,
      };
      if (mode === "edit" && note) {
        await updateNote.mutateAsync({
          id: note._id,
          data: { ...payload, expectedUpdatedAt: navigator.onLine ? saveVersion.current : undefined },
        });
      } else {
        await createNote.mutateAsync(payload);
      }
      if (session === editorSession.current) closeModal();
    } catch (error) {
      if (session === editorSession.current) {
        setSaveError(error instanceof Error ? error.message : "Không thể lưu ghi chú.");
      }
    } finally {
      saveLock.current = false;
    }
  };

  const applySnippet = (
    prefix: string,
    suffix = "",
    placeholder = "",
    lineStartPrefix = false,
  ) => {
    const textarea = textareaRef.current;
    const current = getValues("content") || "";
    if (!textarea) {
      setValue("content", `${current}${prefix}${placeholder}${suffix}`, {
        shouldDirty: true,
      });
      return;
    }

    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const selected = current.slice(start, end);

    let nextValue: string;
    let nextCursorStart: number;
    let nextCursorEnd: number;

    if (lineStartPrefix) {
      const lineBegin = current.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      nextValue =
        current.slice(0, lineBegin) + prefix + current.slice(lineBegin);
      nextCursorStart = start + prefix.length;
      nextCursorEnd = end + prefix.length;
    } else {
      const body = selected || placeholder;
      nextValue =
        current.slice(0, start) + prefix + body + suffix + current.slice(end);
      nextCursorStart = start + prefix.length;
      nextCursorEnd = nextCursorStart + body.length;
    }

    setValue("content", nextValue, { shouldDirty: true });
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursorStart, nextCursorEnd);
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key !== "Tab") return;

    e.preventDefault();
    const textarea = e.currentTarget;
    const value = textarea.value;
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;

    if (e.shiftKey) {
      const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      if (value.slice(lineStart, lineStart + 2) === "  ") {
        const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
        setValue("content", next, { shouldDirty: true });
        requestAnimationFrame(() => {
          textarea.setSelectionRange(
            Math.max(lineStart, start - 2),
            Math.max(lineStart, end - 2),
          );
        });
      }
      return;
    }

    const next = value.slice(0, start) + "  " + value.slice(end);
    setValue("content", next, { shouldDirty: true });
    requestAnimationFrame(() => {
      textarea.setSelectionRange(start + 2, start + 2);
    });
  };

  const addTagValue = (raw: string) => {
    const tag = raw.trim().toLowerCase();
    if (tag && !watchedTags.includes(tag) && watchedTags.length < 10) {
      setValue("tags", [...watchedTags, tag], { shouldDirty: true });
      setTagInput("");
      setShowTagSuggestions(false);
    }
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTagValue(tagInput);
    }
  };

  const handleSelectSuggestion = (tag: string) => {
    if (!watchedTags.includes(tag) && watchedTags.length < 10) {
      setValue("tags", [...watchedTags, tag], { shouldDirty: true });
      setTagInput("");
      setShowTagSuggestions(false);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setValue(
      "tags",
      watchedTags.filter((tag) => tag !== tagToRemove),
      { shouldDirty: true },
    );
  };

  const handleAiFormat = async (action = "format") => {
    const original = getValues("content") || "";
    const format = getValues("format");
    if (!original.trim() || format === "code" || formatRequestRef.current) return;

    const textarea = textareaRef.current;
    const hasSelection = textarea && textarea.selectionStart < textarea.selectionEnd;
    const start = hasSelection ? textarea.selectionStart : 0;
    const end = hasSelection ? textarea.selectionEnd : original.length;
    const selected = original.slice(start, end);
    if (!selected.trim()) return;
    const request = new AbortController();
    formatRequestRef.current = request;
    setIsFormatting(true);
    try {
      const res = await aiApi.formatText(selected, request.signal, action, format);
      if (request.signal.aborted) return;
      const formatted = res.data?.formattedContent;
      if (!res.success || typeof formatted !== "string" || !formatted.trim()) {
        throw new Error("AI không trả về nội dung định dạng. Vui lòng thử lại.");
      }
      const next = original.slice(0, start) + formatted + original.slice(end);
      if (format === "markdown" && !preservedMarkdown(original, next)) {
        throw new Error("Đề xuất đã đổi mã nguồn, công thức, bảng hoặc liên kết. Bản nháp vẫn còn nguyên.");
      }
      if (!noteSchema.shape.content.safeParse(next).success) {
        throw new Error("Bản định dạng vượt giới hạn độ dài của ghi chú.");
      }
      if (formatted === selected) {
        toast("AI không đề xuất thay đổi nội dung.");
        return;
      }
      setFormatPreview({ original, formatted, format, start, end });
    } catch (error) {
      if (!request.signal.aborted) {
        toast.error(error instanceof Error ? error.message : "Lỗi kết nối trợ lý AI");
      }
    } finally {
      if (formatRequestRef.current === request) {
        formatRequestRef.current = null;
        setIsFormatting(false);
      }
    }
  };

  const formatComparison = useMemo(() => formatPreview && splitChangedLines(
    formatPreview.original.slice(formatPreview.start, formatPreview.end), formatPreview.formatted,
  ), [formatPreview]);

  const isFormatPreviewStale = Boolean(formatPreview && (
    watchedContent !== formatPreview.original || watchedFormat !== formatPreview.format
  ));

  const handleApplyAiFormat = () => {
    if (!formatPreview || (getValues("content") || "") !== formatPreview.original ||
        getValues("format") !== formatPreview.format) return;
    const { original, start, end, formatted } = formatPreview;
    setValue("content", original.slice(0, start) + formatted + original.slice(end), {
      shouldDirty: true, shouldValidate: true,
    });
    setFormatPreview(null);
    toast.success("Đã áp dụng định dạng vào bản nháp");
  };

  const handleSuggestMetadata = async () => {
    if ((!watchedTitle.trim() && !watchedContent.trim()) || isSuggestingMeta) {
      return;
    }
    const request = new AbortController();
    metadataRequestRef.current = request;
    setIsSuggestingMeta(true);
    const { title, content } = getValues();
    try {
      const suggestion = await aiApi.suggestMetadata({ title, content }, request.signal);
      if (request.signal.aborted) return;
      if (getValues("title") !== title || getValues("content") !== content) {
        toast("Bản nháp đã thay đổi. Hãy yêu cầu gợi ý lại.");
        return;
      }
      setAiSuggestion(suggestion);
    } catch (error) {
      if (!request.signal.aborted) toast.error(error instanceof Error ? error.message : "Không thể lấy gợi ý AI");
    } finally {
      if (metadataRequestRef.current === request) {
        metadataRequestRef.current = null;
        setIsSuggestingMeta(false);
      }
    }
  };

  const handleCreateSuggestedFolder = async () => {
    if (!aiSuggestion?.suggestedNewFolder || createFolder.isPending) return;
    const session = editorSession.current;
    try {
      const created = await createFolder.mutateAsync({
        name: aiSuggestion.suggestedNewFolder.name,
        color: aiSuggestion.suggestedNewFolder.color,
        icon: aiSuggestion.suggestedNewFolder.icon,
      });
      if (session !== editorSession.current) return;
      setValue("folderId", created._id, { shouldDirty: true });
      setAiSuggestion((prev) =>
        prev
          ? {
              ...prev,
              recommendedFolderId: created._id,
              suggestedNewFolder: null,
            }
          : null,
      );
    } catch {
      // Handled by mutation toast
    }
  };

  const selectedFolderName = useMemo(() => {
    if (!watchedFolderId || !folders) return null;
    return folders.find((f) => f._id === watchedFolderId)?.name || null;
  }, [watchedFolderId, folders]);

  const toggleOptionPanel = (panel: "folder" | "tags") => {
    setActiveOptionPanel((prev) => (prev === panel ? null : panel));
  };

  const markdownActions = [
    {
      label: "Tiêu đề H2",
      icon: Heading2,
      onClick: () => applySnippet("## ", "", "", true),
    },
    {
      label: "In đậm",
      icon: Bold,
      onClick: () => applySnippet("**", "**", "văn bản"),
    },
    {
      label: "In nghiêng",
      icon: Italic,
      onClick: () => applySnippet("*", "*", "văn bản"),
    },
    {
      label: "Inline Code",
      icon: Code,
      onClick: () => applySnippet("`", "`", "code"),
    },
    {
      label: "Khối Code",
      icon: FileCode2,
      onClick: () =>
        applySnippet("\n```typescript\n", "\n```\n", "// code của bạn"),
    },
    {
      label: "Công thức Toán (LaTeX)",
      icon: Sigma,
      onClick: () => applySnippet("\n$$\n", "\n$$\n", "E = mc^2"),
    },
    {
      label: "Sơ đồ Mermaid",
      icon: GitBranch,
      onClick: () =>
        applySnippet(
          "\n```mermaid\nflowchart TD\n  ",
          "\n```\n",
          "A[Bắt đầu] --> B[Hoàn thành]",
        ),
    },
    {
      label: "Checklist",
      icon: CheckSquare,
      onClick: () => applySnippet("- [ ] ", "", "", true),
    },
    {
      label: "Bảng",
      icon: Table,
      onClick: () =>
        applySnippet(
          "\n| Cột 1 | Cột 2 |\n| --- | --- |\n| ",
          " | Giá trị |\n",
          "Nội dung",
        ),
    },
    {
      label: "Trích dẫn",
      icon: Quote,
      onClick: () => applySnippet("> ", "", "", true),
    },
    {
      label: "Liên kết",
      icon: Link2,
      onClick: () => applySnippet("[", "](https://)", "tên liên kết"),
    },
  ];

  const hasCustomColor = Boolean(watchedColor);

  const formatDonutItems: DonutMenuItem[] = [
    {
      id: "markdown",
      label: "Định dạng Markdown",
      shortLabel: "Markdown",
      icon: FileText,
      active: watchedFormat === "markdown",
      onSelect: () => setValue("format", "markdown", { shouldDirty: true }),
    },
    {
      id: "code",
      label: "Mã nguồn (Code)",
      shortLabel: "Code",
      icon: Code2,
      active: watchedFormat === "code",
      onSelect: () => setValue("format", "code", { shouldDirty: true }),
    },
    {
      id: "plain",
      label: "Văn bản thuần",
      shortLabel: "Thuần",
      icon: Pencil,
      active: watchedFormat === "plain",
      onSelect: () => setValue("format", "plain", { shouldDirty: true }),
    },
  ];

  const currentFormatMeta =
    formatDonutItems.find((item) => item.active) || formatDonutItems[0];

  const aiFooterDonutItems: DonutMenuItem[] = [
    {
      id: "ai-suggest",
      label: isSuggestingMeta ? "Đang gợi ý..." : "AI Gợi ý thẻ & tiêu đề",
      shortLabel: "AI Gợi ý",
      icon: Bot,
      disabled:
        isSuggestingMeta || (!watchedTitle.trim() && !watchedContent.trim()),
      onSelect: handleSuggestMetadata,
    },
    ...(watchedFormat !== "code"
      ? [
          {
            id: "ai-format",
            label: isFormatting ? "Đang định dạng..." : "AI Format nội dung",
            shortLabel: "AI Format",
            icon: FileCode2,
            disabled: isFormatting || !watchedContent.trim(),
            onSelect: () => void handleAiFormat(),
          },
          { id: "ai-clarify", label: "Viết rõ hơn", shortLabel: "Viết rõ", icon: Pencil,
            disabled: !watchedContent.trim(), onSelect: () => void handleAiFormat("clarify") },
          { id: "ai-shorten", label: "Rút gọn", icon: FileText,
            disabled: !watchedContent.trim(), onSelect: () => void handleAiFormat("shorten") },
          { id: "ai-handoff", label: "Viết thành tài liệu bàn giao", shortLabel: "Bàn giao", icon: FileText,
            disabled: !watchedContent.trim(), onSelect: () => void handleAiFormat("handoff") },
        ]
      : []),
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isSubmitting) closeModal(); }}>
      <DialogContent
        className={cn(
          "w-[calc(100vw-0.75rem)] sm:w-full h-[92dvh] sm:h-[min(88dvh,780px)] max-h-[94dvh] flex flex-col p-3.5 sm:p-6 gap-3 overflow-y-auto transition-[max-width] duration-200 motion-reduce:transition-none",
          editorMode === "split" ? "max-w-[1120px]" : "max-w-[800px]",
        )}
      >
        <DialogHeader className="shrink-0 flex flex-nowrap items-center justify-between gap-2 pr-8">
          <DialogTitle className="min-w-0 truncate text-base sm:text-lg">
            {mode === "edit" ? "Chỉnh sửa ghi chú" : "Tạo ghi chú mới"}
          </DialogTitle>

          {/* Format + Editor Mode Controls */}
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0">
            {/* Compact 1-icon Format Donut */}
            <DonutMenu
              items={formatDonutItems}
              disabled={isSubmitting}
              title="Định dạng"
              triggerIcon={currentFormatMeta.icon}
              triggerLabel={currentFormatMeta.shortLabel}
              labelBreakpoint="sm"
              ariaLabel={`Định dạng nội dung (${currentFormatMeta.shortLabel}) — bấm hoặc nhấn giữ để đổi`}
              triggerVariant="outline"
              triggerSize="sm"
              triggerClassName="h-8 px-2 sm:px-2.5"
            />

            {/* Write / Preview / Split switcher */}
            <div className="inline-flex flex-nowrap rounded-full border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/80 p-0.5 shrink-0">
              <button
                type="button"
                aria-label="Chế độ soạn thảo"
                onClick={() => setEditorMode("write")}
                aria-pressed={editorMode === "write"}
                className={cn(
                  "inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                  editorMode === "write"
                    ? "bg-card text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)]"
                    : "text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]",
                )}
              >
                <Pencil className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Soạn</span>
              </button>
              <button
                type="button"
                aria-label="Chế độ xem trước"
                onClick={() => setEditorMode("preview")}
                aria-pressed={editorMode === "preview"}
                className={cn(
                  "inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                  editorMode === "preview"
                    ? "bg-card text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)]"
                    : "text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]",
                )}
              >
                <Eye className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">Xem</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("split")}
                aria-pressed={editorMode === "split"}
                className={cn(
                  "hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                  editorMode === "split"
                    ? "bg-card text-[var(--animal-text)] shadow-[var(--animal-shadow-sm)]"
                    : "text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]",
                )}
              >
                <Columns2 className="h-3 w-3" />
                <span>Chia đôi</span>
              </button>
            </div>
          </div>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 flex flex-col min-h-0 gap-3"
        >
          <fieldset disabled={isSubmitting} className="contents">
          {/* Unified Spacious Writing Canvas */}
          <div
            className={cn(
              "flex-1 flex flex-col min-h-0 rounded-[22px] border-2 overflow-hidden transition-colors duration-200",
              errors.title
                ? "border-[var(--animal-error)]"
                : watchedColor
                  ? "border-[var(--animal-border)]"
                  : "border-[var(--animal-border)] bg-[var(--animal-bg-input)] focus-within:border-[var(--animal-primary)]",
            )}
            style={
              watchedColor ? { backgroundColor: watchedColor } : undefined
            }
          >
            {/* Top Title Region */}
            <div
              className={cn(
                "shrink-0 px-4 pt-3 pb-2 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2",
                watchedColor
                  ? "border-[#4a3520]/15"
                  : "border-[var(--animal-border-subtle)]",
              )}
            >
              <div className="flex-1 min-w-0">
                <Label htmlFor="note-title" className="sr-only">
                  Tiêu đề ghi chú
                </Label>
                <input
                  id="note-title"
                  type="text"
                  {...register("title")}
                  placeholder="Tiêu đề ghi chú..."
                  className={cn(
                    "w-full rounded-[10px] px-1 -mx-1 bg-transparent text-[18px] sm:text-xl font-extrabold tracking-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                    watchedColor
                      ? "text-[#4a3520] placeholder:text-[#735b42]/75"
                      : "text-[var(--animal-text)] placeholder:text-[var(--animal-text-muted)]/70",
                  )}
                />
                {errors.title && (
                  <p className="text-xs font-semibold text-[var(--animal-error)] mt-1">
                    {errors.title.message}
                  </p>
                )}
              </div>

              {watchedFormat === "code" && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <Code2
                    className={cn(
                      "h-4 w-4 shrink-0",
                      hasCustomColor
                        ? "text-[#4a3520]"
                        : "text-[var(--animal-primary)]",
                    )}
                  />
                  <Label htmlFor="note-code-lang" className="sr-only">
                    Ngôn ngữ lập trình
                  </Label>
                  <select
                    id="note-code-lang"
                    {...register("language")}
                    className="h-8 rounded-full border border-[var(--animal-border)] bg-card px-3 text-base sm:text-xs font-bold text-[var(--animal-text)] focus:outline-none focus:ring-2 focus:ring-[var(--animal-focus-yellow)]"
                  >
                    {CODE_LANGUAGES.map((lang) => (
                      <option key={lang.value} value={lang.value}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Markdown quick formatting toolbar */}
            {watchedFormat === "markdown" && editorMode !== "preview" && (
              <div
                className={cn(
                  "shrink-0 flex items-center gap-1 overflow-x-auto px-3 py-1.5 border-b select-none",
                  watchedColor
                    ? "border-[#4a3520]/10 bg-white/35"
                    : "border-[var(--animal-border-subtle)]/70 bg-[var(--animal-bg-secondary)]/50",
                )}
              >
                {markdownActions.map((action) => (
                  <button
                    key={action.label}
                    type="button"
                    title={action.label}
                    aria-label={action.label}
                    onClick={action.onClick}
                    className={cn(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                      hasCustomColor
                        ? "text-[#4a3520] hover:bg-[#4a3520]/10"
                        : "text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-content)] hover:text-[var(--animal-text)]",
                    )}
                  >
                    <action.icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            )}

            {/* Editor & Preview Body */}
            <div
              className={cn(
                "flex-1 min-h-0 flex",
                editorMode === "split" ? "flex-row divide-x" : "flex-col",
                hasCustomColor
                  ? "divide-[#4a3520]/15"
                  : "divide-[var(--animal-border-subtle)]",
              )}
            >
              {editorMode !== "preview" && (
                <div className="relative flex-1 min-h-0 flex flex-col">
                  <Label htmlFor="note-content" className="sr-only">
                    Nội dung ghi chú
                  </Label>
                  <textarea
                    id="note-content"
                    {...contentField}
                    ref={(el) => {
                      contentField.ref(el);
                      textareaRef.current = el;
                    }}
                    onChange={(e) => {
                      contentField.onChange(e);
                      updateWikiTrigger(e.currentTarget);
                    }}
                    onKeyUp={(e) => updateWikiTrigger(e.currentTarget)}
                    onKeyDown={handleEditorKeyDown}
                    placeholder={
                      watchedFormat === "code"
                        ? "Dán hoặc viết mã nguồn tại đây (hỗ trợ Tab thụt lề)..."
                        : "Viết Markdown, công thức $E=mc^2$, [[liên kết ghi chú]], code block ```ts hoặc sơ đồ ```mermaid..."
                    }
                    className={cn(
                      "flex-1 w-full min-h-0 resize-none bg-transparent px-4 py-3 text-base sm:text-[15px] leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--animal-primary)] note-content overscroll-contain",
                      watchedFormat === "code" && "font-mono sm:text-[13.5px]",
                      watchedColor
                        ? "text-[#4a3520] placeholder:text-[#735b42]/75"
                        : "text-[var(--animal-text)] placeholder:text-[var(--animal-text-muted)]/65",
                    )}
                  />
                  {wikiMatch && wikiSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Gợi ý liên kết ghi chú"
                      className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 z-30 rounded-[16px] border-[1.5px] border-[var(--animal-border)] bg-card shadow-[var(--animal-shadow-base)] p-1.5 space-y-0.5"
                    >
                      <p className="px-2.5 py-1 text-[11px] font-bold text-[var(--animal-text-muted)]">
                        Chèn [[Liên kết ghi chú]]
                      </p>
                      {wikiSuggestions.map((candidate) => (
                        <button
                          key={candidate._id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            insertWikiLinkSuggestion(candidate.title);
                          }}
                          className="w-full flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-left text-xs font-bold text-[var(--animal-text)] hover:bg-[var(--animal-primary-bg)] transition-colors"
                        >
                          <Link2 className="h-3.5 w-3.5 text-[var(--animal-primary)] shrink-0" />
                          <span className="truncate">{candidate.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editorMode !== "write" && (
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3">
                  {watchedContent.trim() ? (
                    <NoteRenderer
                      content={watchedContent}
                      format={watchedFormat}
                      language={watchedLanguage || null}
                      hasCustomColor={hasCustomColor}
                    />
                  ) : (
                    <p
                      className={cn(
                        "italic text-sm",
                        hasCustomColor
                          ? "text-[#735b42]"
                          : "text-[var(--animal-text-muted)]",
                      )}
                    >
                      Chưa có nội dung để xem trước...
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Subtle Canvas Status Footer */}
            <div
              className={cn(
                "shrink-0 flex items-center justify-between gap-2 px-4 py-2 text-xs border-t",
                watchedColor
                  ? "border-[#4a3520]/10 text-[#5f472e]"
                  : "border-[var(--animal-border-subtle)]/70 text-[var(--animal-text-muted)]",
              )}
            >
              <span className="truncate tabular-nums">
                {autoSaveLabel ? (
                  <span className="inline-flex items-center gap-1 text-[var(--animal-success-active)] dark:text-[var(--animal-success)] font-semibold">
                    <Check className="h-3.5 w-3.5" />
                    {autoSaveLabel}
                  </span>
                ) : (
                  <span className="opacity-85">
                    {contentStats.lines} dòng • {contentStats.words} từ •{" "}
                    {contentStats.chars} ký tự
                  </span>
                )}
              </span>

              {settings.aiEnabled && (
                <DonutMenu
                  items={aiFooterDonutItems}
                  title="Trợ lý AI"
                  triggerIcon={Bot}
                  triggerLabel="AI"
                  labelBreakpoint="always"
                  disabled={isSuggestingMeta || isFormatting}
                  ariaLabel="Trợ lý AI"
                  triggerVariant="secondary"
                  triggerSize="sm"
                  triggerClassName="min-h-11 px-3 sm:min-h-9"
                />
              )}
            </div>
          </div>

          {isFormatting && <AiTaskStatus label="AI đang chuẩn bị bản chỉnh sửa…" />}
          {isSuggestingMeta && <AiTaskStatus label="AI đang gợi ý tiêu đề, thẻ và thư mục…" />}
          {/* Inline AI Metadata Suggestions Strip */}
          {aiSuggestion && (
            <div className="shrink-0 rounded-[18px] border border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)]/85 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--animal-text)] flex items-center gap-1.5">
                  <Bot className="h-3.5 w-3.5 text-[var(--animal-primary)]" />
                  Gợi ý từ 9Router AI
                  {aiSuggestion.reason && (
                    <span className="font-normal text-[var(--animal-text-muted)]">
                      — {aiSuggestion.reason}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label="Đóng gợi ý AI"
                  onClick={() => setAiSuggestion(null)}
                  className="rounded-full p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {aiSuggestion.suggestedTitle &&
                  aiSuggestion.suggestedTitle !== watchedTitle && (
                    <button
                      type="button"
                      onClick={() =>
                        setValue("title", aiSuggestion.suggestedTitle, {
                          shouldDirty: true,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--animal-border)] bg-card px-2.5 py-1 font-semibold text-[var(--animal-text)] hover:border-[var(--animal-primary)]"
                    >
                      <Plus className="h-3 w-3 text-[var(--animal-primary)]" />
                      Tiêu đề: {aiSuggestion.suggestedTitle}
                    </button>
                  )}

                {[...aiSuggestion.existingTags, ...aiSuggestion.newTags]
                  .filter((tag) => !watchedTags.includes(tag))
                  .map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => addTagValue(tag)}
                      disabled={watchedTags.length >= 10}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--animal-border)] bg-card px-2.5 py-1 font-semibold text-[var(--animal-text)] hover:border-[var(--animal-primary)]"
                    >
                      <Plus className="h-3 w-3 text-[var(--animal-primary)]" />
                      #{tag}
                    </button>
                  ))}

                {aiSuggestion.format !== watchedFormat && (
                  <Button type="button" size="sm" variant="outline" onClick={() => {
                    setValue("format", aiSuggestion.format, { shouldDirty: true });
                    if (aiSuggestion.format === "code" && CODE_LANGUAGES.some((language) => language.value === aiSuggestion.language)) {
                      setValue("language", aiSuggestion.language, { shouldDirty: true });
                    }
                  }}>Định dạng · {aiSuggestion.format}</Button>
                )}
                {aiSuggestion.recommendedFolderId &&
                  folders?.some((folder) => folder._id === aiSuggestion.recommendedFolderId) &&
                  aiSuggestion.recommendedFolderId !== watchedFolderId && (
                    <button
                      type="button"
                      onClick={() =>
                        setValue(
                          "folderId",
                          aiSuggestion.recommendedFolderId,
                          { shouldDirty: true },
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--animal-primary)]/50 bg-card px-2.5 py-1 font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Chọn:{" "}
                      {folders?.find(
                        (f) => f._id === aiSuggestion.recommendedFolderId,
                      )?.name || "Thư mục"}
                    </button>
                  )}

                {aiSuggestion.suggestedNewFolder && (
                  <button
                    type="button"
                    onClick={handleCreateSuggestedFolder}
                    disabled={createFolder.isPending}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--animal-primary)] px-2.5 py-1 font-bold text-white"
                  >
                    <FolderPlus className="h-3 w-3" />
                    Tạo &amp; chọn thư mục &quot;
                    {aiSuggestion.suggestedNewFolder.name}&quot;
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact Collapsible Option Toggles */}
          <div className="shrink-0 space-y-2.5">
            <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                aria-expanded={activeOptionPanel === "folder"}
                onClick={() => toggleOptionPanel("folder")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-2.5 sm:px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
                  activeOptionPanel === "folder" || selectedFolderName
                    ? "border-[var(--animal-primary)]/50 bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                    : "border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)]",
                )}
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[76px] sm:max-w-[110px] truncate">
                  {selectedFolderName || "Thư mục"}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
                    activeOptionPanel === "folder" && "rotate-180",
                  )}
                />
              </button>

              <DonutColorPicker
                value={watchedColor}
                onChange={(color) =>
                  setValue("color", color, { shouldDirty: true })
                }
              />

              <button
                type="button"
                aria-expanded={activeOptionPanel === "tags"}
                onClick={() => toggleOptionPanel("tags")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-2.5 sm:px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
                  activeOptionPanel === "tags" || watchedTags.length > 0
                    ? "border-[var(--animal-primary)]/50 bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                    : "border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)]",
                )}
              >
                <Hash className="h-3.5 w-3.5 shrink-0" />
                <span className="tabular-nums">
                  {watchedTags.length > 0
                    ? `Thẻ (${watchedTags.length})`
                    : "Thẻ"}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
                    activeOptionPanel === "tags" && "rotate-180",
                  )}
                />
              </button>
            </div>

            {/* Folder Panel */}
            {activeOptionPanel === "folder" && (
              <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3 animate-animal-fade-up motion-reduce:animate-none">
                <Label htmlFor="note-folder" className="mb-1.5 block text-xs">
                  Chọn thư mục lưu trữ
                </Label>
                <Select id="note-folder" {...register("folderId")}>
                  <option value="">Không có thư mục</option>
                  {folders?.map((folder) => (
                    <option key={folder._id} value={folder._id}>
                      {folder.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {/* Tags Panel */}
            {activeOptionPanel === "tags" && (
              <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3 space-y-2 relative animate-animal-fade-up motion-reduce:animate-none">
                <Label htmlFor="note-tag-input" className="block text-xs">
                  Thẻ (tối đa 10 thẻ)
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="note-tag-input"
                    placeholder="Nhập thẻ và nhấn Enter"
                    value={tagInput}
                    onChange={(e) => {
                      setTagInput(e.target.value);
                      setShowTagSuggestions(true);
                    }}
                    onKeyDown={handleAddTag}
                    onFocus={() => setShowTagSuggestions(true)}
                    onBlur={() => {
                      if (blurTimerRef.current)
                        clearTimeout(blurTimerRef.current);
                      blurTimerRef.current = setTimeout(
                        () => setShowTagSuggestions(false),
                        180,
                      );
                    }}
                    disabled={watchedTags.length >= 10}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Thêm thẻ"
                    onClick={() => addTagValue(tagInput)}
                    disabled={!tagInput.trim() || watchedTags.length >= 10}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                {showTagSuggestions && tagSuggestions.length > 0 && (
                  <div className="absolute left-3 right-3 bottom-full mb-1 z-50 bg-popover border-[1.5px] border-[var(--animal-border)] rounded-[18px] shadow-[var(--animal-shadow-base)] p-1.5">
                    {tagSuggestions.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="w-full px-3 py-2 text-left text-sm font-medium rounded-[12px] hover:bg-[var(--animal-bg-secondary)] flex items-center gap-2 text-[var(--animal-text)]"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(tag);
                        }}
                      >
                        <Hash className="h-3.5 w-3.5 text-[var(--animal-primary)]" />
                        {tag}
                      </button>
                    ))}
                  </div>
                )}

                {watchedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {watchedTags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        onRemove={() => handleRemoveTag(tag)}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {(saveError || errors.content?.message || errors.title?.message) && (
            <p role="alert" className="shrink-0 text-sm text-destructive">
              {saveError || errors.content?.message || errors.title?.message}
            </p>
          )}
          <div className="shrink-0 flex flex-nowrap items-center justify-end gap-2.5 pt-1 select-none">
            <Button
              type="button"
              variant="outline"
              onClick={closeModal}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isAutoSaving}
              className="flex-1 sm:flex-initial"
            >
              {isSubmitting || isAutoSaving
                ? "Đang lưu..."
                : mode === "edit"
                  ? "Cập nhật"
                  : "Tạo mới"}
            </Button>
          </div>
          </fieldset>
        </form>

        <Dialog open={Boolean(formatPreview)} onOpenChange={(open) => {
          if (!open) setFormatPreview(null);
        }}>
          <DialogContent className="flex max-w-4xl flex-col gap-4 overflow-hidden">
            <DialogHeader>
              <DialogTitle>Xem trước định dạng AI</DialogTitle>
              <DialogDescription>
                So sánh nội dung AI đề xuất với bản nháp trước khi áp dụng.
              </DialogDescription>
            </DialogHeader>
            {formatComparison && (
              <div className="min-h-0 max-h-[55dvh] overflow-y-auto overscroll-contain rounded-xl border border-[var(--animal-border)] sm:max-h-[60dvh]">
                <div className="grid min-w-0 divide-y divide-[var(--animal-border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <section className="min-w-0 space-y-2 bg-[var(--animal-bg-secondary)]/60 p-3 sm:p-4">
                    <h3 className="text-sm font-semibold">Nội dung gốc</h3>
                    <pre className="whitespace-pre-wrap font-mono text-sm [overflow-wrap:anywhere]">{formatComparison.before[0]}<mark className="bg-red-500/15 text-inherit">{formatComparison.before[1]}</mark>{formatComparison.before[2]}</pre>
                  </section>
                  <section className="min-w-0 space-y-2 p-3 sm:p-4">
                    <h3 className="text-sm font-semibold">Đề xuất của AI</h3>
                    <pre className="whitespace-pre-wrap font-mono text-sm [overflow-wrap:anywhere]">{formatComparison.after[0]}<mark className="bg-emerald-500/20 text-inherit">{formatComparison.after[1]}</mark>{formatComparison.after[2]}</pre>
                  </section>
                </div>
              </div>
            )}
            {isFormatPreviewStale && (
              <p role="status" className="text-sm text-[var(--animal-text-body)]">
                Bản nháp đã thay đổi. Hãy đóng bản xem trước và chạy lại AI Format.
              </p>
            )}
            <DialogFooter className="shrink-0">
              <Button type="button" variant="outline" onClick={() => setFormatPreview(null)}>
                Bỏ đề xuất
              </Button>
              <Button type="button" disabled={isFormatPreviewStale || isSubmitting} onClick={handleApplyAiFormat}>
                Áp dụng vào bản nháp
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
