import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  FolderKanban,
  FolderPlus,
  FolderOpen,
  ArrowRight,
  Tag,
  Undo2,
  Check,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button, Badge } from "@/components/ui";
import { aiApi } from "@/api/ai";
import {
  FOLDERS_QUERY_KEY,
  NOTES_QUERY_KEY,
  NOTE_STATS_QUERY_KEY,
  TAGS_QUERY_KEY,
} from "@/hooks";
import type { AiOrganizePlan, AiOrganizeUndoData } from "@/types";

interface AiOrganizeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AiOrganizeModal({
  open,
  onOpenChange,
}: AiOrganizeModalProps) {
  const queryClient = useQueryClient();

  const [onlyUncategorized, setOnlyUncategorized] = useState(true);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [plan, setPlan] = useState<AiOrganizePlan | null>(null);
  const [selectedMoveIds, setSelectedMoveIds] = useState<string[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [undoData, setUndoData] = useState<AiOrganizeUndoData | null>(null);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: NOTE_STATS_QUERY_KEY });
  };

  const handleGeneratePlan = async () => {
    if (isPlanning) return;
    setIsPlanning(true);
    setUndoData(null);
    try {
      const result = await aiApi.getOrganizePlan(onlyUncategorized);
      setPlan(result);
      setSelectedMoveIds(result.moves.map((m) => m.noteId));
      setSelectedTagIds(result.tagUpdates.map((t) => t.noteId));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể tạo kế hoạch sắp xếp",
      );
    } finally {
      setIsPlanning(false);
    }
  };

  const handleApply = async () => {
    if (!plan || isApplying) return;
    setIsApplying(true);
    try {
      const moveSet = new Set(selectedMoveIds);
      const tagSet = new Set(selectedTagIds);
      const filteredMoves = plan.moves.filter((m) => moveSet.has(m.noteId));
      const usedTempKeys = new Set(
        filteredMoves
          .map((m) => m.targetFolderTempKey)
          .filter((k): k is string => Boolean(k)),
      );
      const filteredPlan: AiOrganizePlan = {
        ...plan,
        newFolders: plan.newFolders.filter((nf) => usedTempKeys.has(nf.tempKey)),
        moves: filteredMoves,
        tagUpdates: plan.tagUpdates.filter((t) => tagSet.has(t.noteId)),
      };

      const res = await aiApi.applyOrganizePlan(filteredPlan);
      setUndoData(res.undoData);
      invalidateAll();
      toast.success(
        `Đã sắp xếp: tạo ${res.createdFolders.length} thư mục, chuyển ${res.movedCount} ghi chú, cập nhật thẻ ${res.taggedCount} ghi chú`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể áp dụng kế hoạch",
      );
    } finally {
      setIsApplying(false);
    }
  };

  const handleUndo = async () => {
    if (!undoData || isUndoing) return;
    setIsUndoing(true);
    try {
      const res = await aiApi.undoOrganizePlan(undoData);
      setUndoData(null);
      invalidateAll();
      toast.success(
        `Đã hoàn tác ${res.restoredNotesCount} ghi chú và dọn ${res.deletedFoldersCount} thư mục mới`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Không thể hoàn tác sắp xếp",
      );
    } finally {
      setIsUndoing(false);
    }
  };

  const toggleMove = (noteId: string) => {
    setSelectedMoveIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    );
  };

  const toggleTag = (noteId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-0.75rem)] max-w-3xl max-h-[90dvh] flex flex-col p-4 sm:p-6 gap-3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-[var(--animal-primary)]" />
            AI Tự Động Sắp Xếp Kho Ghi Chú
          </DialogTitle>
        </DialogHeader>

        {/* Scope & trigger bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyUncategorized(true)}
              aria-pressed={onlyUncategorized}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                onlyUncategorized
                  ? "bg-[var(--animal-primary)] text-white"
                  : "bg-card text-[var(--animal-text-body)] border border-[var(--animal-border-subtle)]"
              }`}
            >
              Chưa có thư mục
            </button>
            <button
              type="button"
              onClick={() => setOnlyUncategorized(false)}
              aria-pressed={!onlyUncategorized}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                !onlyUncategorized
                  ? "bg-[var(--animal-primary)] text-white"
                  : "bg-card text-[var(--animal-text-body)] border border-[var(--animal-border-subtle)]"
              }`}
            >
              50 ghi chú gần đây
            </button>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleGeneratePlan}
            disabled={isPlanning}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${isPlanning ? "animate-spin" : ""}`} />
            <span>{isPlanning ? "Đang phân tích..." : "Phân tích & Đề xuất"}</span>
          </Button>
        </div>

        {/* Plan preview */}
        <div className="flex-1 overflow-y-auto overscroll-contain space-y-4 pr-1">
          {!plan ? (
            <p className="text-sm text-[var(--animal-text-muted)] py-8 text-center">
              Chọn phạm vi rồi bấm <strong>Phân tích &amp; Đề xuất</strong> để
              9Router AI lập kế hoạch phân loại thư mục và gắn thẻ cho bạn xem
              trước.
            </p>
          ) : (
            <>
              <div className="rounded-[16px] border border-[var(--animal-border-subtle)] bg-[var(--animal-primary-bg)]/70 p-3.5 text-sm text-[var(--animal-text)]">
                <p className="font-bold">{plan.summary}</p>
                <p className="text-xs text-[var(--animal-text-muted)] mt-1 tabular-nums">
                  Đã quét {plan.scannedCount} ghi chú • {plan.newFolders.length}{" "}
                  thư mục mới • {plan.moves.length} di chuyển •{" "}
                  {plan.tagUpdates.length} cập nhật thẻ
                </p>
              </div>

              {plan.newFolders.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[var(--animal-text-muted)] flex items-center gap-1.5">
                    <FolderPlus className="h-3.5 w-3.5" />
                    Thư mục mới sẽ tạo ({plan.newFolders.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {plan.newFolders.map((nf) => (
                      <div
                        key={nf.tempKey}
                        className="rounded-[14px] border border-[var(--animal-border-subtle)] bg-card p-3 text-xs space-y-1"
                      >
                        <div className="font-bold text-sm text-[var(--animal-text)] flex items-center gap-2">
                          <FolderOpen
                            className="h-4 w-4 shrink-0"
                            style={{ color: nf.color }}
                          />
                          <span>{nf.name}</span>
                        </div>
                        {nf.reason && (
                          <p className="text-[var(--animal-text-muted)]">
                            {nf.reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {plan.moves.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[var(--animal-text-muted)] tabular-nums">
                    Chuyển vào thư mục ({selectedMoveIds.length}/
                    {plan.moves.length})
                  </h3>
                  <div className="space-y-1.5">
                    {plan.moves.map((mv) => {
                      const checked = selectedMoveIds.includes(mv.noteId);
                      return (
                        <label
                          key={mv.noteId}
                          className="flex items-start gap-2.5 rounded-[14px] border border-[var(--animal-border-subtle)] bg-card px-3 py-2 text-xs cursor-pointer hover:border-[var(--animal-border-hover)]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMove(mv.noteId)}
                            className="mt-1 accent-[var(--animal-primary)]"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold text-[var(--animal-text)]">
                              <span className="truncate">{mv.noteTitle}</span>
                              <ArrowRight className="h-3.5 w-3.5 text-[var(--animal-primary)] shrink-0" />
                              <Badge variant="secondary">
                                {mv.targetFolderName}
                              </Badge>
                            </div>
                            {mv.reason && (
                              <p className="text-[var(--animal-text-muted)] mt-0.5">
                                {mv.reason}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {plan.tagUpdates.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[var(--animal-text-muted)] flex items-center gap-1.5 tabular-nums">
                    <Tag className="h-3.5 w-3.5" />
                    Cập nhật thẻ ({selectedTagIds.length}/
                    {plan.tagUpdates.length})
                  </h3>
                  <div className="space-y-1.5">
                    {plan.tagUpdates.map((tu) => {
                      const checked = selectedTagIds.includes(tu.noteId);
                      return (
                        <label
                          key={tu.noteId}
                          className="flex items-start gap-2.5 rounded-[14px] border border-[var(--animal-border-subtle)] bg-card px-3 py-2 text-xs cursor-pointer hover:border-[var(--animal-border-hover)]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTag(tu.noteId)}
                            className="mt-1 accent-[var(--animal-primary)]"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="font-bold text-[var(--animal-text)] truncate">
                              {tu.noteTitle}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {tu.addTags.map((t) => (
                                <Badge key={t} variant="success">
                                  +{t}
                                </Badge>
                              ))}
                              {tu.removeTags.map((t) => (
                                <Badge key={t} variant="destructive">
                                  -{t}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          {undoData && (
            <Button
              type="button"
              variant="outline"
              onClick={handleUndo}
              disabled={isUndoing}
              className="gap-1.5 mr-auto"
            >
              <Undo2 className="h-4 w-4" />
              <span>{isUndoing ? "Đang hoàn tác..." : "Hoàn tác sắp xếp"}</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Đóng
          </Button>
          {plan && (selectedMoveIds.length > 0 || selectedTagIds.length > 0) && (
            <Button
              type="button"
              onClick={handleApply}
              disabled={isApplying}
              className="gap-1.5"
            >
              <Check className="h-4 w-4" />
              <span>{isApplying ? "Đang áp dụng..." : "Áp dụng kế hoạch"}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
