import { create } from "zustand";
import type { Note } from "@/types";

interface DeleteNoteDialogState {
  note: Note | null;
  openDeleteDialog: (note: Note) => void;
  closeDeleteDialog: () => void;
}

export const useDeleteNoteDialogStore = create<DeleteNoteDialogState>((set) => ({
  note: null,
  openDeleteDialog: (note) => set({ note }),
  closeDeleteDialog: () => set({ note: null }),
}));
