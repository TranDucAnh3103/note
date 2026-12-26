import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  useFolders,
  useTags,
} from "@/hooks";
import type { AiOrganizeAppliedItem, AiOrganizeError, AiOrganizePlan, AiOrganizeUndoData } from "@/types";

interface AiOrganizeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folderId?: string;
  tag?: string;
  selectedNoteIds?: string[];
}

export default function AiOrganizeModal({
  open,
  onOpenChange,
  folderId, tag, selectedNoteIds,
}: AiOrganizeModalProps) {
  const queryClient = useQueryClient();

  const [scope, setScope] = useState("unfiled");
  const [scopeFolder, setScopeFolder] = useState("");
  const [scopeTag, setScopeTag] = useState("");
  const { data: folders } = useFolders();
  const { data: tags } = useTags();
  const [errors, setErrors] = useState<AiOrganizeError[]>([]);
  const [applied, setApplied] = useState<AiOrganizeAppliedItem[]>([]);
  const { data: history } = useQuery({
    queryKey: ["ai-organize-history"], queryFn: aiApi.organizeHistory, enabled: open,
  });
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
    queryClient.invalidateQueries({ queryKey: ["ai-organize-history"] });
  };

  const handleGeneratePlan = async () => {
    if (isPlanning || isApplying || isUndoing) return;
    if ((scope === "selected" && !selectedNoteIds?.length) ||
        (scope === "current" && !folderId && !tag) ||
        (scope === "folder" && !scopeFolder) || (scope === "tag" && !scopeTag)) {
      toast.error("Hãy chọn phạm vi hoặc ghi chú cần sắp xếp.");
      return;
    }
    setIsPlanning(true);
    setPlan(null);
    setErrors([]);
    try {
      const result = await aiApi.getOrganizePlan({
        onlyUncategorized: scope === "unfiled",
        ...(scope === "current" ? { folderId, tag } : {}),
        ...(scope === "folder" ? { folderId: scopeFolder } : {}),
        ...(scope === "tag" ? { tag: scopeTag } : {}),
        ...(scope === "selected" ? { noteIds: selectedNoteIds } : {}),
      });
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

  const handleApply = async (resumeId?: string) => {
    const operationId = resumeId || plan?.operationId;
    if (!operationId || isApplying || isUndoing) return;
    setIsApplying(true);
    try {
      const res = await aiApi.applyOrganizePlan(resumeId ? { operationId } : {
        operationId,
        moves: plan?.moves.filter((move) => selectedMoveIds.includes(move.noteId)),
        tagUpdates: plan?.tagUpdates.filter((update) => selectedTagIds.includes(update.noteId)),
      });
      setUndoData(res.undoData);
      setPlan(null);
      setErrors(res.errors);
      setApplied(res.applied);
      invalidateAll();
      toast.success(`Đã chuyển ${res.movedCount} ghi chú và cập nhật thẻ cho ${res.taggedCount} ghi chú`);
    } catch (error) {
      void queryClient.invalidateQueries({ queryKey: ["ai-organize-history"] });
      toast.error(error instanceof Error ? error.message : "Không thể áp dụng kế hoạch.");
    } finally {
      setIsApplying(false);
    }
  };

  const handleUndo = async (target: AiOrganizeUndoData) => {
    if (isUndoing || isApplying) return;
    setIsUndoing(true);
    try {
      const res = await aiApi.undoOrganizePlan(target);
      if (undoData?.operationId === target.operationId) setUndoData(null);
      setErrors(res.errors);
      setApplied([]);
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
          <label className="grid gap-1 text-sm">
            Phạm vi sắp xếp
            <select value={scope} disabled={isPlanning || isApplying || isUndoing}
              onChange={(event) => {
                setScope(event.currentTarget.value);
                setPlan(null);
              }} className="rounded-lg border bg-background p-2">
              <option value="unfiled">Chưa có thư mục</option>
              <option value="recent">Kho ghi chú</option>
              {Boolean(folders?.length) && <option value="folder">Theo thư mục</option>}
              {Boolean(tags?.length) && <option value="tag">Theo thẻ</option>}
              {(folderId || tag) && <option value="current">Thư mục hoặc thẻ đang xem</option>}
              {Boolean(selectedNoteIds?.length) && <option value="selected">Ghi chú đã chọn</option>}
            </select>
          </label>

          {scope === "folder" && (
            <label className="grid min-w-40 gap-1 text-sm">
              Thư mục
              <select className="rounded-lg border bg-background p-2" disabled={isPlanning || isApplying || isUndoing}
                value={scopeFolder} onChange={(event) => {
                  setScopeFolder(event.currentTarget.value);
                  setPlan(null);
                }}>
                <option value="">Chọn thư mục</option>
                {folders?.map((folder) => <option key={folder._id} value={folder._id}>{folder.name}</option>)}
              </select>
            </label>
          )}
          {scope === "tag" && (
            <label className="grid min-w-40 gap-1 text-sm">
              Thẻ
              <select className="rounded-lg border bg-background p-2" disabled={isPlanning || isApplying || isUndoing}
                value={scopeTag} onChange={(event) => {
                  setScopeTag(event.currentTarget.value);
                  setPlan(null);
                }}>
                <option value="">Chọn thẻ</option>
                {tags?.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          )}
          <Button
            type="button"
            size="sm"
            onClick={handleGeneratePlan}
            disabled={isPlanning || isApplying || isUndoing}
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
                  Đã quét {plan.scannedCount}/{plan.total} ghi chú • {plan.newFolders.length}{" "}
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
                                {mv.sourceFolderName} → {mv.targetFolderName}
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

        {errors.length > 0 && (
          <ul role="status" className="max-h-28 overflow-auto rounded-xl border p-3 text-sm">
            {errors.map((error, index) => (
              <li key={index}>{error.noteId && <a className="underline" href={"/notes/" + error.noteId}>Mở ghi chú · </a>}{error.message}</li>
            ))}
          </ul>
        )}
        {applied.length > 0 && (
          <details className="shrink-0 rounded-xl border px-3 py-2 text-sm">
            <summary>Kết quả theo ghi chú ({applied.length})</summary>
            <ul className="max-h-28 space-y-1 overflow-auto py-2">
              {applied.map((item) => <li key={item.noteId}>
                <a className="underline" href={"/notes/" + item.noteId}>Mở ghi chú</a>
                {" · "}{[item.changedFolder ? "Đã chuyển thư mục" : "", item.changedTags ? "Đã cập nhật thẻ" : ""].filter(Boolean).join(", ")}
              </li>)}
            </ul>
          </details>
        )}
        {Boolean(history?.length) && (
          <details className="shrink-0 rounded-xl border px-3 py-2 text-sm">
            <summary>Lịch sử sắp xếp</summary>
            <ul className="max-h-32 space-y-2 overflow-auto py-2">
              {history?.map((entry) => (
                <li key={entry._id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{entry.plan.summary} · {
                    entry.status === "undone" ? "Đã hoàn tác" :
                    entry.status === "undoing" ? "Đang hoàn tác" :
                    entry.status === "applying" ? "Đang áp dụng" :
                    `${entry.result?.movedCount ?? 0} di chuyển, ${entry.result?.taggedCount ?? 0} gắn thẻ`
                  }</span>
                  {entry.status === "applying" && (
                    <Button type="button" size="sm" variant="outline" disabled={isUndoing || isApplying}
                      onClick={() => void handleApply(entry._id)}>Tiếp tục áp dụng</Button>
                  )}
                  {(entry.status === "applied" || entry.status === "undoing") && (
                    <Button type="button" size="sm" variant="outline" disabled={isUndoing || isApplying}
                      onClick={() => void handleUndo({ operationId: entry._id })}>Hoàn tác</Button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
        <DialogFooter className="gap-2 pt-2">
          {undoData && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleUndo(undoData)}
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
              onClick={() => void handleApply()}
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
