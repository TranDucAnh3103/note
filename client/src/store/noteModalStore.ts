import { create } from "zustand";
import type { Note, NoteFormat } from "@/types";
import { ensureAuthenticated } from "./authPromptStore";

export interface NoteDraft {
  title?: string;
  content?: string;
  format?: NoteFormat;
  language?: string | null;
  tags?: string[];
}

interface NoteModalState {
  isOpen: boolean;
  mode: "create" | "edit";
  note: Note | null;
  folderId: string | null;
  draft: NoteDraft | null;
  openCreateModal: (folderId?: string | null, draft?: NoteDraft | null) => void;
  openEditModal: (note: Note) => void;
  closeModal: () => void;
}

export const useNoteModalStore = create<NoteModalState>((set) => ({
  isOpen: false,
  mode: "create",
  note: null,
  folderId: null,
  draft: null,
  openCreateModal: (folderId = null, draft = null) => {
    if (!ensureAuthenticated("tạo và lưu ghi chú mới")) return;
    set({
      isOpen: true,
      mode: "create",
      note: null,
      folderId,
      draft,
    });
  },
  openEditModal: (note) => {
    if (!ensureAuthenticated("chỉnh sửa ghi chú")) return;
    set({
      isOpen: true,
      mode: "edit",
      note,
      folderId: null,
      draft: null,
    });
  },
  closeModal: () =>
    set({
      isOpen: false,
      note: null,
      folderId: null,
      draft: null,
    }),
}));
