import api from "./client";
import type {
  ApiResponse,
  AiAssistAction,
  AiChatActionChip,
  AiChatProposal,
  AiCommentSummary,
  AiMetadataSuggestion,
  AiOrganizePlan,
  AiOrganizeUndoData,
  AiSmartCapturePreview,
  Folder,
  Note,
} from "@/types";

const AI_TIMEOUT = 60000;

export const aiApi = {
  listModels: async (config?: {
    provider?: string;
    baseUrl?: string;
    apiKey?: string;
  }): Promise<{
    ok: boolean;
    provider: string;
    baseUrl: string;
    activeModel: string;
    models: string[];
  }> => {
    const res = await api.post<
      never,
      ApiResponse<{
        ok: boolean;
        provider: string;
        baseUrl: string;
        activeModel: string;
        models: string[];
      }>
    >("/ai/models", config || {}, { timeout: 15000 });
    return res.data;
  },

  formatText: (content: string) =>
    api.post("/ai/format", { content }, { timeout: AI_TIMEOUT }),

  summarizeNote: (noteId: string) =>
    api.post("/ai/summarize", { noteId }, { timeout: AI_TIMEOUT }),

  suggestMetadata: async (payload: {
    title?: string;
    content?: string;
  }): Promise<AiMetadataSuggestion> => {
    const res = await api.post<never, ApiResponse<AiMetadataSuggestion>>(
      "/ai/suggest-metadata",
      payload,
      { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  smartCapture: async (payload: {
    rawText: string;
    autoCreate?: boolean;
  }): Promise<{
    created: boolean;
    note?: Note;
    createdFolder?: Folder | null;
    preview: AiSmartCapturePreview;
  }> => {
    const res = await api.post<
      never,
      ApiResponse<{
        created: boolean;
        note?: Note;
        createdFolder?: Folder | null;
        preview: AiSmartCapturePreview;
      }>
    >("/ai/smart-capture", payload, { timeout: AI_TIMEOUT });
    return res.data;
  },

  getOrganizePlan: async (
    onlyUncategorized = true,
  ): Promise<AiOrganizePlan> => {
    const res = await api.post<never, ApiResponse<AiOrganizePlan>>(
      "/ai/organize/plan",
      { onlyUncategorized },
      { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  applyOrganizePlan: async (
    plan: AiOrganizePlan,
  ): Promise<{
    createdFolders: Folder[];
    movedCount: number;
    taggedCount: number;
    undoData: AiOrganizeUndoData;
  }> => {
    const res = await api.post<
      never,
      ApiResponse<{
        createdFolders: Folder[];
        movedCount: number;
        taggedCount: number;
        undoData: AiOrganizeUndoData;
      }>
    >("/ai/organize/apply", { plan }, { timeout: AI_TIMEOUT });
    return res.data;
  },

  undoOrganizePlan: async (
    undoData: AiOrganizeUndoData,
  ): Promise<{ restoredNotesCount: number; deletedFoldersCount: number }> => {
    const res = await api.post<
      never,
      ApiResponse<{ restoredNotesCount: number; deletedFoldersCount: number }>
    >("/ai/organize/undo", { undoData }, { timeout: AI_TIMEOUT });
    return res.data;
  },

  assist: async (payload: {
    content: string;
    action: AiAssistAction;
    language?: string | null;
  }): Promise<{ action: AiAssistAction; result: string }> => {
    const res = await api.post<
      never,
      ApiResponse<{ action: AiAssistAction; result: string }>
    >("/ai/assist", payload, { timeout: AI_TIMEOUT });
    return res.data;
  },

  summarizeComments: async (noteId: string): Promise<AiCommentSummary> => {
    const res = await api.post<never, ApiResponse<AiCommentSummary>>(
      "/ai/summarize-comments",
      { noteId },
      { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  chat: async (
    query: string,
    history?: Array<{ role: "user" | "assistant"; content: string }>,
  ): Promise<{
    success: boolean;
    data: { response: string; proposal?: AiChatProposal };
  }> =>
    api.post("/ai/chat", { query, history }, { timeout: AI_TIMEOUT }),

  confirmChatProposal: async (
    proposalId: string,
    confirm: boolean,
  ): Promise<{
    actionsExecuted?: AiChatActionChip[];
    errors?: string[];
    cancelled?: boolean;
  }> => {
    const res = await api.post<never, ApiResponse<{
      actionsExecuted?: AiChatActionChip[];
      errors?: string[];
      cancelled?: boolean;
    }>>("/ai/chat/confirm", { proposalId, confirm }, { timeout: AI_TIMEOUT });
    return res.data;
  },
};
