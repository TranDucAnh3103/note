import { useEffect, useState, useMemo, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { X, Hash, Plus, Sparkles, Check } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import {
  Button,
  Input,
  Textarea,
  Select,
  Badge,
  Label,
} from "@/components/ui";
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
import { NOTE_COLORS } from "@/constants";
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

  // Reset form when modal opens or mode/note changes
  useEffect(() => {
    if (isOpen) {
      setAutoSaveLabel(null);
      setTagInput("");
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

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent className="sm:max-w-[680px] lg:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Chỉnh sửa ghi chú" : "Tạo ghi chú mới"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Title */}
          <div>
            <Label htmlFor="note-title" className="sr-only">
              Tiêu đề ghi chú
            </Label>
            <Input
              id="note-title"
              {...register("title")}
              placeholder="Tiêu đề ghi chú..."
              className="text-base font-bold"
              status={errors.title ? "error" : undefined}
              autoFocus
            />
            {errors.title && (
              <p className="text-xs font-semibold text-[var(--animal-error)] mt-1.5 ml-2">
                {errors.title.message}
              </p>
            )}
          </div>

          {/* Content - with dynamic pastel color */}
          <div>
            <div className="flex justify-between items-center mb-2 gap-2">
              <Label htmlFor="note-content">Nội dung</Label>
              {settings.aiEnabled && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isFormatting || !watchedContent.trim()}
                  onClick={handleAiFormat}
                  className="gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--animal-primary)]" />
                  {isFormatting ? "Đang định dạng..." : "AI Format"}
                </Button>
              )}
            </div>
            <Textarea
              id="note-content"
              {...register("content")}
              placeholder="Viết nội dung ghi chú của bạn..."
              className={cn(
                "min-h-[28dvh] sm:min-h-[32vh] resize-y note-content transition-colors duration-200",
                watchedColor && "text-[#4a3520] placeholder:text-[#735b42]",
              )}
              style={
                watchedColor ? { backgroundColor: watchedColor } : undefined
              }
            />
            <div className="flex items-center justify-between mt-1.5 px-1 text-xs text-[var(--animal-text-muted)]">
              <span>
                {autoSaveLabel && (
                  <span className="inline-flex items-center gap-1 text-[var(--animal-success-active)] dark:text-[var(--animal-success)] font-semibold">
                    <Check className="h-3.5 w-3.5" />
                    {autoSaveLabel}
                  </span>
                )}
              </span>
              <span>
                {contentStats.words} từ • {contentStats.chars} ký tự
              </span>
            </div>
          </div>

          {/* Folder */}
          <div>
            <Label htmlFor="note-folder" className="mb-2 block">
              Thư mục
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

          {/* Tags */}
          <div>
            <Label htmlFor="note-tag-input" className="mb-2 block">
              Thẻ (Tags)
            </Label>
            <div className="space-y-2 relative">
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
                    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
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
                <div className="absolute z-50 w-full mt-1 bg-popover border-[1.5px] border-[var(--animal-border)] rounded-[18px] shadow-[var(--animal-shadow-base)] p-1.5">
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
                <div className="flex flex-wrap gap-2 pt-1">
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
          </div>

          {/* Color */}
          <div>
            <Label className="mb-2 block">Màu nền ghi chú</Label>
            <div className="flex flex-wrap gap-2.5">
              {NOTE_COLORS.map((color) => {
                const selected = watchedColor === color.value;
                return (
                  <button
                    key={color.name}
                    type="button"
                    aria-label={`Chọn màu ${color.name}`}
                    aria-pressed={selected}
                    onClick={() =>
                      setValue("color", color.value, { shouldDirty: true })
                    }
                    className={cn(
                      "w-9 h-9 rounded-full border-2 transition-transform duration-150 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]",
                      selected
                        ? "border-[var(--animal-primary)] ring-2 ring-[var(--animal-primary)]/30 scale-110"
                        : "border-[var(--animal-border)] hover:scale-105",
                    )}
                    style={{
                      backgroundColor: color.value || "var(--animal-bg-content)",
                    }}
                    title={color.name}
                  >
                    {!color.value && (
                      <X className="w-4 h-4 text-[var(--animal-text-muted)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeModal}>
              Hủy
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Đang lưu..."
                : mode === "edit"
                  ? "Cập nhật"
                  : "Tạo mới"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
