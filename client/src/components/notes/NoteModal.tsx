import { useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Hash,
  Plus,
  Sparkles,
  Check,
  FolderOpen,
  ChevronDown,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button, Input, Select, Badge, Label } from "@/components/ui";
import DonutColorPicker from "./DonutColorPicker";
import {
  useNoteModalStore,
  useFolders,
  useCreateNote,
  useUpdateNote,
  useTags,
  NOTES_QUERY_KEY,
  TAGS_QUERY_KEY,
} from "@/hooks";
import { noteApi } from "@/api/notes";
import { aiApi } from "@/api/ai";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/settingsStore";

const noteSchema = z.object({
  title: z.string().min(1, "Vui lòng nhập tiêu đề").max(200),
  content: z.string().max(100000).optional(),
  folderId: z.string().nullable().optional(),
  tags: z.array(z.string()).max(10).optional(),
  color: z.string().nullable().optional(),
});

type NoteFormData = z.infer<typeof noteSchema>;

export default function NoteModal() {
  const queryClient = useQueryClient();
  const { isOpen, mode, note, folderId, closeModal } = useNoteModalStore();
  const { data: folders } = useFolders();
  const { data: existingTags } = useTags();
  const { settings } = useSettingsStore();
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();

  const [tagInput, setTagInput] = useState("");
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);
  const [isFormatting, setIsFormatting] = useState(false);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const [activeOptionPanel, setActiveOptionPanel] = useState<
    "folder" | "tags" | null
  >(null);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      folderId: null,
      tags: [],
      color: null,
    },
  });

  const rawWatchedTags = watch("tags");
  const watchedTags = useMemo(() => rawWatchedTags || [], [rawWatchedTags]);
  const watchedColor = watch("color");
  const watchedContent = watch("content") || "";
  const watchedTitle = watch("title") || "";
  const watchedFolderId = watch("folderId");

  const contentStats = useMemo(() => {
    const chars = watchedContent.length;
    const words = watchedContent.trim()
      ? watchedContent.trim().split(/\s+/).length
      : 0;
    return { chars, words };
  }, [watchedContent]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  // Safe, silent auto-save ONLY when form is dirty in edit mode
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
      !isDirty
    ) {
      return;
    }

    const delay = Math.max(30000, settings.autoSaveDelay || 30000);
    autoSaveTimerRef.current = setTimeout(async () => {
      const current = getValues();
      if (!current.title.trim()) return;

      try {
        await noteApi.update(note._id, {
          title: current.title,
          content: current.content,
          folderId: current.folderId || null,
          tags: current.tags,
          color: current.color || undefined,
        });
        reset(current, { keepValues: true });
        queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
        const now = new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        });
        setAutoSaveLabel(`Đã tự động lưu lúc ${now}`);
      } catch {
        // Silent failure on auto-save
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
    watchedTitle,
    watchedContent,
    watchedFolderId,
    watchedTags,
    watchedColor,
    getValues,
    reset,
    queryClient,
  ]);

  // Tag suggestions based on input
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

  // Reset form & keep extra options closed by default when modal opens
  useEffect(() => {
    if (isOpen) {
      setAutoSaveLabel(null);
      setTagInput("");
      setShowTagSuggestions(false);
      setActiveOptionPanel(null);
      if (mode === "edit" && note) {
        reset({
          title: note.title,
          content: note.content,
          folderId:
            typeof note.folderId === "object"
              ? note.folderId?._id || ""
              : note.folderId || "",
          tags: note.tags,
          color: note.color,
        });
      } else {
        reset({
          title: "",
          content: "",
          folderId: folderId || "",
          tags: [],
          color: null,
        });
      }
    }
  }, [isOpen, mode, note, folderId, reset]);

  const onSubmit = async (data: NoteFormData) => {
    try {
      if (mode === "edit" && note) {
        await updateNote.mutateAsync({
          id: note._id,
          data: {
            ...data,
            folderId: data.folderId || null,
            color: data.color || undefined,
          },
        });
      } else {
        await createNote.mutateAsync({
          ...data,
          folderId: data.folderId || null,
          color: data.color || undefined,
        });
      }
      closeModal();
    } catch {
      // Error handled by mutation toast
    }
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

  const handleAiFormat = async () => {
    if (!watchedContent.trim() || isFormatting) return;
    setIsFormatting(true);
    try {
      const res: any = await aiApi.formatText(watchedContent);
      if (res?.success && res?.data?.formattedContent) {
        setValue("content", res.data.formattedContent, { shouldDirty: true });
        toast.success("Đã định dạng nội dung bằng AI");
      } else {
        toast.error("Không thể định dạng nội dung");
      }
    } catch (err: any) {
      toast.error(err?.message || "Lỗi kết nối trợ lý AI");
    } finally {
      setIsFormatting(false);
    }
  };

  const selectedFolderName = useMemo(() => {
    if (!watchedFolderId || !folders) return null;
    return folders.find((f) => f._id === watchedFolderId)?.name || null;
  }, [watchedFolderId, folders]);

  const toggleOptionPanel = (panel: "folder" | "tags") => {
    setActiveOptionPanel((prev) => (prev === panel ? null : panel));
  };

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent className="w-[calc(100vw-0.75rem)] sm:w-full max-w-[740px] h-[90dvh] sm:h-[min(84dvh,720px)] max-h-[92dvh] flex flex-col p-3.5 sm:p-6 gap-3 overflow-y-auto">
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {mode === "edit" ? "Chỉnh sửa ghi chú" : "Tạo ghi chú mới"}
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 flex flex-col min-h-0 gap-3"
        >
          {/* Unified Spacious Writing Canvas (Title on top, Note content below) */}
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
                "shrink-0 px-4 pt-3.5 pb-2.5 border-b",
                watchedColor
                  ? "border-[#4a3520]/15"
                  : "border-[var(--animal-border-subtle)]",
              )}
            >
              <Label htmlFor="note-title" className="sr-only">
                Tiêu đề ghi chú
              </Label>
              <input
                id="note-title"
                type="text"
                {...register("title")}
                placeholder="Tiêu đề ghi chú..."
                className={cn(
                  "w-full bg-transparent text-[18px] sm:text-xl font-extrabold tracking-tight focus:outline-none",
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

            {/* Bottom Note Body Region */}
            <Label htmlFor="note-content" className="sr-only">
              Nội dung ghi chú
            </Label>
            <textarea
              id="note-content"
              {...register("content")}
              placeholder="Viết nội dung ghi chú của bạn..."
              className={cn(
                "flex-1 w-full min-h-0 resize-none bg-transparent px-4 py-3 text-[16px] leading-relaxed focus:outline-none note-content overscroll-contain",
                watchedColor
                  ? "text-[#4a3520] placeholder:text-[#735b42]/75"
                  : "text-[var(--animal-text)] placeholder:text-[var(--animal-text-muted)]/65",
              )}
            />

            {/* Subtle Canvas Status Footer */}
            <div
              className={cn(
                "shrink-0 flex items-center justify-between gap-2 px-4 py-2 text-xs border-t",
                watchedColor
                  ? "border-[#4a3520]/10 text-[#5f472e]"
                  : "border-[var(--animal-border-subtle)]/70 text-[var(--animal-text-muted)]",
              )}
            >
              <span className="truncate">
                {autoSaveLabel ? (
                  <span className="inline-flex items-center gap-1 text-[var(--animal-success-active)] dark:text-[var(--animal-success)] font-semibold">
                    <Check className="h-3.5 w-3.5" />
                    {autoSaveLabel}
                  </span>
                ) : (
                  <span className="opacity-80">
                    {contentStats.words} từ • {contentStats.chars} ký tự
                  </span>
                )}
              </span>

              {settings.aiEnabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isFormatting || !watchedContent.trim()}
                  onClick={handleAiFormat}
                  className={cn(
                    "h-7 px-2.5 gap-1 text-xs",
                    watchedColor && "text-[#4a3520] hover:bg-[#4a3520]/10",
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--animal-primary-active)]" />
                  {isFormatting ? "Đang sửa..." : "AI Format"}
                </Button>
              )}
            </div>
          </div>

          {/* Compact Collapsible Option Toggles (Default CLOSED to save writing space) */}
          <div className="shrink-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={activeOptionPanel === "folder"}
                onClick={() => toggleOptionPanel("folder")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
                  activeOptionPanel === "folder" || selectedFolderName
                    ? "border-[var(--animal-primary)]/50 bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                    : "border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)]",
                )}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="max-w-[110px] truncate">
                  {selectedFolderName || "Thư mục"}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-150",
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
                  "inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] focus-visible:ring-offset-2",
                  activeOptionPanel === "tags" || watchedTags.length > 0
                    ? "border-[var(--animal-primary)]/50 bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]"
                    : "border-[var(--animal-border)] bg-[var(--animal-bg-content)] text-[var(--animal-text-body)] hover:bg-[var(--animal-bg-secondary)]",
                )}
              >
                <Hash className="h-3.5 w-3.5" />
                <span>
                  {watchedTags.length > 0
                    ? `Thẻ (${watchedTags.length})`
                    : "Thẻ"}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-150",
                    activeOptionPanel === "tags" && "rotate-180",
                  )}
                />
              </button>
            </div>

            {/* Folder Panel (only shown when toggled open) */}
            {activeOptionPanel === "folder" && (
              <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3 animate-animal-fade-up">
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

            {/* Tags Panel (only shown when toggled open) */}
            {activeOptionPanel === "tags" && (
              <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3 space-y-2 relative animate-animal-fade-up">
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

          <div className="shrink-0 flex items-center justify-end gap-2.5 pt-1 select-none">
            <Button
              type="button"
              variant="outline"
              onClick={closeModal}
              className="flex-1 sm:flex-initial"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial"
            >
              {isSubmitting
                ? "Đang lưu..."
                : mode === "edit"
                  ? "Cập nhật"
                  : "Tạo mới"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
