import { useState, useRef, useEffect } from "react";
import { Upload, X, FileText } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button, Select, Label } from "@/components/ui";
import { useImportModalStore } from "@/store";
import { useFolders, useCreateNote } from "@/hooks";
import { parseImportedFile } from "@/utils/importNote";
import { SUPPORTED_IMPORT_EXTENSIONS } from "@/utils/markdown";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_FILES_PER_BATCH = 20;

export default function ImportNoteModal() {
  const { isOpen, targetFolderId, closeModal } = useImportModalStore();
  const { data: folders } = useFolders();
  const createNote = useCreateNote();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Sync folder selection whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedFolderId(targetFolderId || "");
      setFiles([]);
      setIsDragging(false);
    }
  }, [isOpen, targetFolderId]);

  const appendValidFiles = (incoming: FileList | File[]) => {
    const valid: File[] = [];
    let rejectedCount = 0;

    for (const file of Array.from(incoming)) {
      const lower = file.name.toLowerCase();
      const isSupported =
        lower === "dockerfile" ||
        SUPPORTED_IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext));
      if (!isSupported || file.size > MAX_FILE_SIZE_BYTES) {
        rejectedCount++;
        continue;
      }
      valid.push(file);
    }

    if (rejectedCount > 0) {
      toast.error(
        "Chỉ hỗ trợ file .txt, .md hoặc file mã nguồn dung lượng tối đa 2MB mỗi file.",
      );
    }

    if (valid.length > 0) {
      setFiles((prev) => {
        const merged = [...prev, ...valid];
        if (merged.length > MAX_FILES_PER_BATCH) {
          toast.error(`Tối đa ${MAX_FILES_PER_BATCH} file mỗi lần nhập.`);
          return merged.slice(0, MAX_FILES_PER_BATCH);
        }
        return merged;
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      appendValidFiles(e.target.files);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      appendValidFiles(e.dataTransfer.files);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImport = async () => {
    if (files.length === 0 || isImporting) return;
    setIsImporting(true);
    let successCount = 0;

    try {
      for (const file of files) {
        const { title, content, tags, format, language } =
          await parseImportedFile(file);
        await createNote.mutateAsync({
          title,
          content,
          tags,
          format,
          language,
          folderId: selectedFolderId || null,
        });
        successCount++;
      }
      toast.success(`Đã nhập thành công ${successCount} ghi chú`);
      setFiles([]);
      closeModal();
    } catch {
      toast.error("Lỗi trong quá trình nhập ghi chú");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={closeModal}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Nhập ghi chú từ file</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label htmlFor="import-folder" className="mb-2 block">
              Thư mục đích
            </Label>
            <Select
              id="import-folder"
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
            >
              <option value="">Không có thư mục</option>
              {folders?.map((folder) => (
                <option key={folder._id} value={folder._id}>
                  {folder.name}
                </option>
              ))}
            </Select>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Chọn hoặc kéo thả file .txt và .md"
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "border-2 border-dashed rounded-[20px] p-7 flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
              isDragging
                ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]"
                : "border-[var(--animal-border)] bg-[var(--animal-bg-input)]/50 hover:bg-[var(--animal-bg-secondary)]/60",
            )}
          >
            <div className="rounded-full bg-[var(--animal-primary-bg)] p-3.5 mb-3">
              <Upload className="h-7 w-7 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
            </div>
            <p className="text-sm font-bold text-[var(--animal-text)]">
              Nhấn hoặc kéo thả file vào đây
            </p>
            <p className="text-xs text-[var(--animal-text-muted)] mt-1">
              Hỗ trợ .md, .txt và file code (.ts, .js, .py, .sql, .json...) • tối
              đa 2MB/file
            </p>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              multiple
              accept={SUPPORTED_IMPORT_EXTENSIONS.join(",")}
              onChange={handleFileChange}
            />
          </div>

          {files.length > 0 && (
            <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
              <Label className="block">File đã chọn ({files.length}):</Label>
              {files.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between px-3 py-2 rounded-[14px] bg-[var(--animal-bg-secondary)] text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--animal-primary)]" />
                    <span className="truncate font-medium">{file.name}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Bỏ chọn ${file.name}`}
                    onClick={() => removeFile(index)}
                    className="rounded-full p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-error)] hover:bg-black/5 shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={closeModal} disabled={isImporting}>
            Hủy
          </Button>
          <Button
            onClick={handleImport}
            disabled={files.length === 0 || isImporting}
          >
            {isImporting ? "Đang xử lý..." : "Nhập ghi chú"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
