import { create } from "zustand";
import { ensureAuthenticated } from "./authPromptStore";

interface ImportModalState {
  isOpen: boolean;
  targetFolderId: string | null;
  openModal: (folderId?: string | null) => void;
  closeModal: () => void;
}

export const useImportModalStore = create<ImportModalState>((set) => ({
  isOpen: false,
  targetFolderId: null,
  openModal: (folderId = null) => {
    if (!ensureAuthenticated("nhập ghi chú từ tệp")) return;
    set({
      isOpen: true,
      targetFolderId: folderId,
    });
  },
  closeModal: () =>
    set({
      isOpen: false,
      targetFolderId: null,
    }),
}));
