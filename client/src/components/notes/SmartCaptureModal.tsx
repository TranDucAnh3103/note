import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, FolderPlus, FolderOpen, Tag, Check, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button, Input, Label, Badge, Select } from "@/components/ui";
import NoteRenderer from "./NoteRenderer";
import { aiApi } from "@/api/ai";
import { FOLDERS_QUERY_KEY, NOTES_QUERY_KEY, TAGS_QUERY_KEY, useFolders } from "@/hooks";
import type { AiSmartCapturePreview, NoteFormat } from "@/types";
import { CODE_LANGUAGES } from "@/utils/markdown";

interface SmartCaptureModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SmartCaptureModal({
  open,
  onOpenChange,
}: SmartCaptureModalProps) {
  const { data: folders } = useFolders();
  const queryClient = useQueryClient();
  const saveRef = useRef<string | null>(null);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [saveSummary, setSaveSummary] = useState(false);

  const [rawText, setRawText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [preview, setPreview] = useState<AiSmartCapturePreview | null>(null);
  const [createProposedFolder, setCreateProposedFolder] = useState(true);

  const handleAnalyze = async () => {
    if (!rawText.trim() || isAnalyzing) return;
    setIsAnalyzing(true);
    setSaveError("");
    try {
      const res = await aiApi.smartCapture({ rawText, autoCreate: false });
      setPreview(res.preview);
      setSaveSummary(false);
      setCreateProposedFolder(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể phân tích nội dung",
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!preview || savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setSaveError("");
    try {
      saveRef.current ??= Array.from(crypto.getRandomValues(new Uint8Array(12)),
        (byte) => byte.toString(16).padStart(2, "0")).join("");
      await aiApi.saveCapture(saveRef.current, { ...preview, summary: saveSummary ? preview.summary : "" }, createProposedFolder);
      for (const queryKey of [NOTES_QUERY_KEY, FOLDERS_QUERY_KEY, TAGS_QUERY_KEY]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      saveRef.current = null;
      setRawText("");
      setPreview(null);
      toast.success("Đã lưu ghi chú");
      onOpenChange(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Không thể lưu ghi chú. Có thể thử lại.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const useOriginal = () => {
    setSaveError("");
    setSaveSummary(false);
    setCreateProposedFolder(false);
    setPreview({
      title: preview?.title || "Ghi chú nhanh", content: rawText, format: "plain",
      language: null, tags: [], folderId: null, newFolder: null, summary: "",
    });
  };

  const handleReset = () => {
    setPreview(null);
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!isSaving) onOpenChange(nextOpen); }}>
      <DialogContent className="w-[calc(100vw-0.75rem)] max-w-3xl max-h-[90dvh] flex flex-col p-4 sm:p-6 gap-3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[var(--animal-primary)]" />
            Dán nhanh &amp; Tự phân loại bằng AI
          </DialogTitle>
        </DialogHeader>

        {!preview ? (
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <p className="text-xs sm:text-sm text-[var(--animal-text-body)]">
              Dán văn bản thô, đoạn hội thoại, công thức hoặc mã nguồn. 9Router
              AI sẽ tự đặt tiêu đề, chuẩn hóa Markdown/Code, gợi ý thẻ và chọn
              hoặc tạo thư mục phù hợp.
            </p>
            <Label htmlFor="smart-capture-raw" className="sr-only">
              Nội dung thô
            </Label>
            <textarea
              id="smart-capture-raw"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Dán nội dung của bạn vào đây..."
              className="w-full min-h-[240px] flex-1 rounded-[20px] border-2 border-[var(--animal-border)] bg-[var(--animal-bg-input)] p-4 text-base sm:text-sm text-[var(--animal-text)] placeholder:text-[var(--animal-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)] note-content"
            />
            <p className="text-xs">{rawText.length.toLocaleString("vi-VN")} / 100.000 ký tự</p>
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={!rawText.trim() || isAnalyzing} onClick={useOriginal}>Dùng nguyên văn</Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Hủy
              </Button>
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing || !rawText.trim()}
                className="gap-1.5"
              >
                <Bot className="h-4 w-4" />
                <span>{isAnalyzing ? "Đang phân tích..." : "Phân tích & Đề xuất"}</span>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain space-y-4 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="sc-title">Tiêu đề đề xuất</Label>
                <Input
                  id="sc-title"
                  value={preview.title}
                  maxLength={200}
                  disabled={isSaving}
                  onChange={(e) =>
                    setPreview({ ...preview, title: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sc-format">Định dạng</Label>
                <Select
                  id="sc-format"
                  value={preview.format}
                  onChange={(e) =>
                    setPreview({
                      ...preview,
                      format: e.target.value as NoteFormat,
                    })
                  }
                >
                  <option value="markdown">Markdown</option>
                  <option value="code">Code</option>
                  <option value="plain">Văn bản thuần</option>
                </Select>
              </div>

              {preview.format === "code" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="sc-lang">Ngôn ngữ</Label>
                  <Select
                    id="sc-lang"
                    value={preview.language || "typescript"}
                    onChange={(e) =>
                      setPreview({ ...preview, language: e.target.value })
                    }
                  >
                    {CODE_LANGUAGES.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
              <div className="space-y-1.5">
                  <Label htmlFor="sc-folder">Thư mục</Label>
                  <Select
                    id="sc-folder"
                    value={preview.folderId || ""}
                    onChange={(e) =>
                      setPreview({
                        ...preview,
                        folderId: e.target.value || null,
                      })
                    }
                  >
                    <option value="">Không có thư mục</option>
                    {folders?.map((f) => (
                      <option key={f._id} value={f._id}>
                        {f.name}
                      </option>
                    ))}
                  </Select>
              </div>
            </div>

            {preview.newFolder && !preview.folderId && (
              <div className="rounded-[16px] border border-[var(--animal-primary)]/40 bg-[var(--animal-primary-bg)] p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--animal-text)]">
                  <FolderPlus className="h-4 w-4 text-[var(--animal-primary)]" />
                  <span>
                    Đề xuất tạo thư mục mới:{" "}
                    <strong>{preview.newFolder.name}</strong>
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant={createProposedFolder ? "default" : "outline"}
                  onClick={() => setCreateProposedFolder((v) => !v)}
                  className="h-8 gap-1 text-xs"
                >
                  {createProposedFolder ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Sẽ tự tạo thư mục</span>
                    </>
                  ) : (
                    <>
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>Bỏ qua tạo mới</span>
                    </>
                  )}
                </Button>
              </div>
            )}

            {preview.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--animal-text-muted)] mr-1">
                  <Tag className="h-3.5 w-3.5" />
                  Thẻ đề xuất:
                </span>
                {preview.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    onRemove={() =>
                      setPreview({
                        ...preview,
                        tags: preview.tags.filter((t) => t !== tag),
                      })
                    }
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            {preview.analyzedLength !== undefined && rawText.length > preview.analyzedLength && (
              <p className="text-sm" role="status">
                AI chỉ đọc {preview.analyzedLength.toLocaleString("vi-VN")} ký tự đầu.
                {" "}<button type="button" className="underline" onClick={useOriginal}>Dùng nguyên văn</button>
              </p>
            )}
            <label className="grid gap-1 text-sm">
              Nội dung sẽ lưu
              <textarea value={preview.content} maxLength={100000} disabled={isSaving}
                className="min-h-28 rounded-xl border bg-background p-2"
                onChange={(event) => {
                  setSaveSummary(false);
                  setPreview({ ...preview, content: event.currentTarget.value });
                }} />
            </label>
            {preview.summary && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={saveSummary} disabled={isSaving}
                  onChange={(event) => setSaveSummary(event.currentTarget.checked)} />
                <span>Lưu tóm tắt AI · {preview.summary}</span>
              </label>
            )}
            {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
            <div className="rounded-[18px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-content)] p-4 max-h-[260px] overflow-y-auto overscroll-contain">
              <NoteRenderer
                content={preview.content}
                format={preview.format}
                language={preview.language}
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={handleReset}
                className="gap-1.5"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Sửa văn bản thô</span>
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={isSaving || !preview.title.trim() || !preview.content.trim()}
                className="gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>{isSaving ? "Đang lưu..." : "Tạo ghi chú"}</span>
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
