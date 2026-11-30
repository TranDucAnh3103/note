import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/AlertDialog";
import { useDeleteNoteDialogStore } from "@/store";
import { useDeleteNote } from "@/hooks";

export default function NoteDeleteDialog() {
  const { note, closeDeleteDialog } = useDeleteNoteDialogStore();
  const deleteNote = useDeleteNote();

  const handleConfirm = () => {
    if (!note) return;
    deleteNote.mutate(note._id);
    closeDeleteDialog();
  };

  return (
    <AlertDialog
      open={Boolean(note)}
      onOpenChange={(open) => {
        if (!open) closeDeleteDialog();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa ghi chú?</AlertDialogTitle>
          <AlertDialogDescription>
            Bạn có chắc chắn muốn chuyển "{note?.title}" vào thùng rác không?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
          >
            Xóa
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
