import api from "./client";

const AI_TIMEOUT = 45000;

export const aiApi = {
  formatText: (content: string) =>
    api.post("/ai/format", { content }, { timeout: AI_TIMEOUT }),

  summarizeNote: (noteId: string) =>
    api.post("/ai/summarize", { noteId }, { timeout: AI_TIMEOUT }),

  chat: (query: string) =>
    api.post("/ai/chat", { query }, { timeout: AI_TIMEOUT }),
};
