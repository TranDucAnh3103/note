import { create } from "zustand";
import { useAuthStore } from "./authStore";

interface AuthPromptState {
  isOpen: boolean;
  actionDescription: string;
  openPrompt: (actionDescription?: string) => void;
  closePrompt: () => void;
}

const DEFAULT_ACTION_DESCRIPTION = "tạo và lưu trữ ghi chú của bạn";

export const useAuthPromptStore = create<AuthPromptState>((set) => ({
  isOpen: false,
  actionDescription: DEFAULT_ACTION_DESCRIPTION,
  openPrompt: (actionDescription = DEFAULT_ACTION_DESCRIPTION) =>
    set({
      isOpen: true,
      actionDescription,
    }),
  closePrompt: () =>
    set({
      isOpen: false,
      actionDescription: DEFAULT_ACTION_DESCRIPTION,
    }),
}));

export function ensureAuthenticated(actionDescription?: string): boolean {
  if (useAuthStore.getState().isAuthenticated) {
    return true;
  }
  useAuthPromptStore.getState().openPrompt(actionDescription);
  return false;
}
