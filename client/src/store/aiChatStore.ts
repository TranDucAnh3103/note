import { create } from "zustand";
import type { AiChatContext } from "@/types";

interface ChatLaunch {
  request: AiChatContext | null;
  open: (context: AiChatContext) => void;
  consume: () => void;
}

export const useAiChatStore = create<ChatLaunch>((set) => ({
  request: null,
  open: (request) => set({ request }),
  consume: () => set({ request: null }),
}));
