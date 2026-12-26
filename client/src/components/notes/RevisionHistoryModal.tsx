import { useEffect, useMemo, useState } from "react";
import { History, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Button } from "@/components/ui";
import { useNoteRevisions, useRestoreNoteRevision } from "@/hooks";
import type { Note } from "@/types";
import { computeLineDiff } from "@/utils/diff";
import { formatSmartDate } from "@/utils/date";
import { cn } from "@/lib/utils";
import { plainNoteTitle } from "@/api/notes";

interface RevisionHistoryModalProps {
  note: Note;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function RevisionHistoryModal({ note, open, onOpenChange }: RevisionHistoryModalProps) {
  const history = useNoteRevisions(note._id, open);
  const restore = useRestoreNoteRevision(note._id);
  const [selected, setSelected] = useState("");
  const [compare, setCompare] = useState(false);
  const [confirmation, setConfirmation] = useState<{ id: string; version: string } | null>(null);
  const [failure, setFailure] = useState("");
  const revision = history.data?.find((item) => item._id === selected) ?? history.data?.[0];
  const sameContent = revision && plainNoteTitle(revision.title) === note.title &&
    (revision.content || "") === (note.content || "") && revision.format === (note.format || "markdown") &&
    (revision.language || null) === (note.language || null) &&
    JSON.stringify(revision.tags || []) === JSON.stringify(note.tags || []);
  const diff = useMemo(() => compare && revision
    ? computeLineDiff(revision.content || "", note.content || "") : [], [compare, revision, note.content]);

  useEffect(() => {
    if (open) return;
    setSelected("");
    setCompare(false);
    setConfirmation(null);
    setFailure("");
  }, [open]);

  const confirmRestore = async () => {
    if (!confirmation || restore.isPending) return;
    if (confirmation.version !== note.updatedAt) {
      setConfirmation(null);
      setFailure("Ghi chú đã thay đổi. Hãy xem lại phiên bản trước khi khôi phục.");
      return;
    }
    setFailure("");
    try {
      await restore.mutateAsync({ revisionId: confirmation.id, expectedUpdatedAt: confirmation.version });
      onOpenChange(false);
    } catch (error) {
      setConfirmation(null);
      setFailure(error instanceof Error ? error.message : "Không thể khôi phục phiên bản.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!restore.isPending) onOpenChange(next); }}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-[820px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5 text-[var(--animal-primary)]" /> Lịch sử phiên bản
          </DialogTitle>
          <DialogDescription>
            Chọn một bản cũ để xem nội dung sẽ khôi phục. MemoStack giữ tối đa 15 bản gần nhất.
          </DialogDescription>
        </DialogHeader>

        {history.isLoading && <p role="status" className="text-sm">Đang tải phiên bản…</p>}
        {history.isError && (
          <div role="alert" className="space-y-2 text-sm">
            <p>Không tải được lịch sử phiên bản. {history.error.message}</p>
            <Button variant="outline" onClick={() => void history.refetch()}>Thử lại</Button>
          </div>
        )}
        {!history.isLoading && !history.isError && !revision && (
          <p className="text-sm">Chưa có bản cũ. MemoStack lưu bản trước đó khi ghi chú thay đổi.</p>
        )}
        {revision && (
          <>
            <label className="grid gap-1 text-sm font-semibold">
              Phiên bản
              <select value={revision._id} disabled={restore.isPending}
                className="min-w-0 rounded-xl border bg-background p-2"
                onChange={(event) => {
                  setSelected(event.currentTarget.value);
                  setConfirmation(null);
                  setFailure("");
                }}>
                {history.data?.map((item, index) => (
                  <option key={item._id} value={item._id}>
                    {formatSmartDate(item.savedAt)} · {index === 0 ? "Bản cũ gần nhất" : plainNoteTitle(item.title)}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">{plainNoteTitle(revision.title)}</p>
                <p className="break-words text-xs text-muted-foreground">
                  {revision.format}{revision.tags?.length ? " · " + revision.tags.join(", ") : ""}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" aria-pressed={compare}
                disabled={restore.isPending} onClick={() => setCompare((value) => !value)}>
                {compare ? "Xem bản sẽ khôi phục" : "So sánh với bản hiện tại"}
              </Button>
            </div>
            <div className="max-h-[40dvh] min-h-16 overflow-auto overscroll-contain rounded-xl border p-3 font-mono text-xs [overflow-wrap:anywhere]">
              {compare ? (
                <>
                  <p className="mb-2 font-semibold">− Bản cũ · + Bản hiện tại</p>
                  {diff.map((line, index) => (
                    <div key={index} className={cn("whitespace-pre-wrap",
                      line.type === "remove" && "bg-red-500/10", line.type === "add" && "bg-emerald-500/15")}>
                      {line.type === "remove" ? "− " : line.type === "add" ? "+ " : "  "}{line.text}
                    </div>
                  ))}
                </>
              ) : <pre className="whitespace-pre-wrap">{revision.content || "Phiên bản này không có nội dung."}</pre>}
            </div>
            {failure && <p className="text-sm text-destructive" role="alert">{failure}</p>}
            {confirmation ? (
              <div className="space-y-2 rounded-xl border p-3">
                <p className="text-sm">Khôi phục tiêu đề, nội dung, định dạng và thẻ của bản đã chọn. Bản hiện tại sẽ được giữ trong lịch sử.</p>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button variant="outline" disabled={restore.isPending} onClick={() => setConfirmation(null)}>Hủy</Button>
                  <Button disabled={restore.isPending} onClick={() => void confirmRestore()}>
                    {restore.isPending ? "Đang khôi phục…" : "Xác nhận khôi phục"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2">
                {sameContent && <p className="text-sm text-muted-foreground">Bản này giống bản hiện tại.</p>}
                <Button disabled={Boolean(sameContent)} onClick={() => {
                  setFailure("");
                  setConfirmation({ id: revision._id, version: note.updatedAt });
                }}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Khôi phục phiên bản này
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
