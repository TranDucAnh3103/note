import { useMemo, useState } from "react";
import { GitCommit, History, RotateCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Badge, Button, LoadingScreen } from "@/components/ui";
import { useNoteRevisions, useRestoreNoteRevision } from "@/hooks";
import { computeLineDiff } from "@/utils/diff";
import { formatSmartDate } from "@/utils/date";
import { cn } from "@/lib/utils";

interface RevisionHistoryModalProps {
  noteId: string;
  currentTitle: string;
  currentContent: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function RevisionHistoryModal({
  noteId,
  currentTitle,
  currentContent,
  open,
  onOpenChange,
}: RevisionHistoryModalProps) {
  const { data: revisions = [], isLoading } = useNoteRevisions(noteId, open);
  const restoreRevision = useRestoreNoteRevision(noteId);
  const [selectedRevisionId, setSelectedRevisionId] = useState<string | null>(
    null,
  );

  const activeRevision =
    revisions.find((r) => r._id === selectedRevisionId) ||
    revisions[0] ||
    null;

  const diffLines = useMemo(() => {
    if (!activeRevision) return [];
    return computeLineDiff(activeRevision.content || "", currentContent || "");
  }, [activeRevision, currentContent]);

  const handleRestore = async () => {
    if (!activeRevision) return;
    await restoreRevision.mutateAsync(activeRevision._id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[820px] max-h-[86vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-[var(--animal-primary)]" />
            <span>Lịch sử phiên bản</span>
          </DialogTitle>
          <DialogDescription>
            Lưu tối đa 15 bản gần nhất. So sánh thay đổi so với nội dung hiện
            tại ({currentTitle}) hoặc khôi phục lại.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-12">
            <LoadingScreen text="Đang tải lịch sử phiên bản..." />
          </div>
        ) : revisions.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <GitCommit className="h-9 w-9 mx-auto text-[var(--animal-text-muted)]" />
            <p className="text-sm font-bold text-[var(--animal-text)]">
              Chưa có phiên bản cũ nào
            </p>
            <p className="text-xs text-[var(--animal-text-muted)]">
              Khi bạn chỉnh sửa tiêu đề hoặc nội dung, hệ thống sẽ tự động lưu
              bản sao trước đó.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-4 min-h-0 flex-1 overflow-hidden">
            {/* Revision list */}
            <div className="space-y-1.5 overflow-y-auto overscroll-contain pr-1 max-h-[45vh] md:max-h-[55vh]">
              {revisions.map((rev, idx) => {
                const isSelected = activeRevision?._id === rev._id;
                return (
                  <button
                    key={rev._id}
                    type="button"
                    onClick={() => setSelectedRevisionId(rev._id)}
                    className={cn(
                      "w-full text-left rounded-[16px] border px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)]",
                      isSelected
                        ? "border-[var(--animal-primary)] bg-[var(--animal-primary-bg)]"
                        : "border-[var(--animal-border-subtle)] bg-card hover:border-[var(--animal-border-hover)]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--animal-text)] tabular-nums">
                        Bản #{revisions.length - idx}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {rev.format}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold text-[var(--animal-text-body)] truncate mt-0.5">
                      {rev.title}
                    </p>
                    <p className="text-[11px] text-[var(--animal-text-muted)] mt-0.5">
                      {formatSmartDate(rev.savedAt)}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Diff viewer */}
            {activeRevision && (
              <div className="rounded-[20px] border-[1.5px] border-[var(--animal-border-subtle)] bg-card p-3.5 flex flex-col min-h-0 max-h-[55vh]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--animal-border-subtle)]">
                  <div className="text-xs">
                    <span className="font-extrabold text-[var(--animal-text)]">
                      {activeRevision.title}
                    </span>
                    <span className="ml-2 text-[var(--animal-text-muted)]">
                      ({formatSmartDate(activeRevision.savedAt)})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--animal-error)]/15 text-[var(--animal-error)]">
                      - Bản cũ
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--animal-primary)]/15 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]">
                      + Hiện tại
                    </span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/35 font-mono text-xs divide-y divide-[var(--animal-border-subtle)]/30">
                  {diffLines.map((line, i) => (
                    <div
                      key={`${line.type}-${i}`}
                      className={cn(
                        "flex gap-2 px-3 py-1 whitespace-pre-wrap break-words",
                        line.type === "remove" &&
                          "bg-[var(--animal-error)]/12 text-[var(--animal-error)]",
                        line.type === "add" &&
                          "bg-[var(--animal-primary)]/12 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]",
                        line.type === "same" && "text-[var(--animal-text-body)]",
                      )}
                    >
                      <span className="w-4 shrink-0 select-none font-bold">
                        {line.type === "remove"
                          ? "-"
                          : line.type === "add"
                            ? "+"
                            : " "}
                      </span>
                      <span className="flex-1">{line.text || " "}</span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-3">
                  <Button
                    type="button"
                    onClick={handleRestore}
                    disabled={restoreRevision.isPending}
                    className="gap-1.5"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>
                      {restoreRevision.isPending
                        ? "Đang khôi phục..."
                        : "Khôi phục phiên bản này"}
                    </span>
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
