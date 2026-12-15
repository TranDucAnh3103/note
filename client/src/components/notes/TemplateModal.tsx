import { useMemo, useState } from "react";
import {
  FileText,
  FolderPlus,
  LayoutTemplate,
  Search,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Badge, Button, Input, LoadingScreen } from "@/components/ui";
import { useDeleteTemplate, useTemplates } from "@/hooks";
import { useNoteModalStore } from "@/store";
import type { NoteTemplateItem } from "@/types";
import { cn } from "@/lib/utils";

interface TemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultFolderId?: string | null;
}

export default function TemplateModal({
  open,
  onOpenChange,
  defaultFolderId = null,
}: TemplateModalProps) {
  const { data, isLoading } = useTemplates(open);
  const deleteTemplate = useDeleteTemplate();
  const { openCreateModal } = useNoteModalStore();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const builtIn = data?.builtIn || [];
  const custom = data?.custom || [];
  const allTemplates = useMemo(
    () => [...builtIn, ...custom],
    [builtIn, custom],
  );

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allTemplates;
    return allTemplates.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        (tpl.description || "").toLowerCase().includes(q) ||
        tpl.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [allTemplates, search]);

  const activeTemplate: NoteTemplateItem | null =
    filteredTemplates.find((tpl) => tpl._id === selectedId) ||
    filteredTemplates[0] ||
    null;

  const handleUseTemplate = (tpl: NoteTemplateItem) => {
    openCreateModal(defaultFolderId, {
      title: tpl.name,
      content: tpl.content,
      format: tpl.format || "markdown",
      language: tpl.language || null,
      tags: tpl.tags || [],
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[760px] max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutTemplate className="h-5 w-5 text-[var(--animal-primary)]" />
            <span>Thư viện mẫu ghi chú</span>
          </DialogTitle>
          <DialogDescription>
            Chọn mẫu dựng sẵn hoặc mẫu cá nhân của bạn để tạo ghi chú nhanh.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--animal-text-muted)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm mẫu theo tên, mô tả hoặc thẻ..."
            aria-label="Tìm kiếm mẫu ghi chú"
            className="pl-10"
          />
        </div>

        {isLoading ? (
          <div className="py-10">
            <LoadingScreen text="Đang tải mẫu ghi chú..." />
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <FileText className="h-9 w-9 mx-auto text-[var(--animal-text-muted)]" />
            <p className="text-sm font-bold text-[var(--animal-text)]">
              Không tìm thấy mẫu phù hợp
            </p>
            <p className="text-xs text-[var(--animal-text-muted)]">
              Thử từ khóa khác hoặc mở bất kỳ ghi chú nào để lưu thành mẫu mới.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 min-h-0 flex-1 overflow-hidden">
            {/* Template list */}
            <div className="space-y-1.5 overflow-y-auto overscroll-contain pr-1 max-h-[45vh] md:max-h-[50vh]">
              {filteredTemplates.map((tpl) => {
                const isSelected = activeTemplate?._id === tpl._id;
                return (
                  <button
                    key={tpl._id}
                    type="button"
                    onClick={() => setSelectedId(tpl._id)}
                    className={cn(
                      "w-full text-left rounded-[16px] border px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                      isSelected
                        ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]"
                        : "border-[var(--animal-border-subtle)] bg-card hover:border-[var(--animal-border-hover)]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-[var(--animal-text)] truncate">
                        {tpl.name}
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {tpl.isBuiltIn ? "Có sẵn" : "Cá nhân"}
                      </Badge>
                    </div>
                    {tpl.description && (
                      <p className="text-[11px] text-[var(--animal-text-muted)] line-clamp-2 mt-1">
                        {tpl.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Template preview */}
            {activeTemplate && (
              <div className="rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/45 p-4 flex flex-col min-h-0 max-h-[50vh]">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm text-[var(--animal-text)] truncate">
                      {activeTemplate.name}
                    </h3>
                    {activeTemplate.description && (
                      <p className="text-xs text-[var(--animal-text-muted)] mt-0.5">
                        {activeTemplate.description}
                      </p>
                    )}
                  </div>
                  {!activeTemplate.isBuiltIn && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Xóa mẫu cá nhân"
                      disabled={deleteTemplate.isPending}
                      onClick={() => deleteTemplate.mutate(activeTemplate._id)}
                      className="text-[var(--animal-error)] shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {activeTemplate.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2.5">
                    {activeTemplate.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[11px]">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}

                <pre className="flex-1 overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--animal-border-subtle)] bg-card p-3 text-xs font-mono text-[var(--animal-text-body)] whitespace-pre-wrap break-words">
                  {activeTemplate.content}
                </pre>

                <div className="flex justify-end pt-3">
                  <Button
                    type="button"
                    onClick={() => handleUseTemplate(activeTemplate)}
                    className="gap-1.5"
                  >
                    <FolderPlus className="h-4 w-4" />
                    <span>Dùng mẫu này</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
