import api from "./client";
import type {
  ApiResponse,
  AiAssistAction,
  AiAssistResult,
  AiChatActionChip,
  AiChatContext,
  AiNoteSource,
  AiChatProposal,
  AiCommentSummary,
  AiCommentScope,
  AiMetadataSuggestion,
  AiOrganizePlan,
  AiOrganizeError,
  AiOrganizeAppliedItem,
  AiOrganizeHistoryItem,
  AiOrganizeUndoData,
  AiSmartCapturePreview,
  Folder,
  Note,
  NoteFormat,
} from "@/types";

const AI_TIMEOUT = 60000;

export const aiApi = {
  listModels: async (config?: {
    provider?: string;
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    fastModel?: string;
    probe?: boolean;
  }): Promise<{
    ok: boolean;
    provider: string;
    baseUrl: string;
    activeModel: string;
    models: string[];
    capabilities?: Record<"text" | "json" | "tools", { ok: boolean; error?: string }>;
  }> => {
    const res = await api.post<
      never,
      ApiResponse<{
        ok: boolean;
        provider: string;
        baseUrl: string;
        activeModel: string;
        models: string[];
        capabilities?: Record<"text" | "json" | "tools", { ok: boolean; error?: string }>;
      }>
    >("/ai/models", config || {}, { timeout: config?.probe ? AI_TIMEOUT : 15000 });
    return res.data;
  },

  formatText: (content: string, signal?: AbortSignal, action = "format", format: NoteFormat = "markdown") =>
    api.post<never, ApiResponse<{ formattedContent: string }>>(
      "/ai/format", { content, action, format }, { timeout: AI_TIMEOUT, signal },
    ),

  summarizeNote: async (noteId: string, mode: string) => {
    const res = await api.post<never, ApiResponse<{ summary: string; tags: string[]; updatedAt: string }>>(
      "/ai/summarize", { noteId, mode, preview: true }, { timeout: 180000 },
    );
    return res.data;
  },

  saveSummary: async (noteId: string, summary: string, expectedUpdatedAt: string) => {
    const res = await api.post<never, ApiResponse<Note>>(
      "/ai/summarize/apply", { noteId, summary, expectedUpdatedAt }, { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  suggestMetadata: async (payload: {
    title?: string;
    content?: string;
  }, signal?: AbortSignal): Promise<AiMetadataSuggestion> => {
    const res = await api.post<never, ApiResponse<AiMetadataSuggestion>>(
      "/ai/suggest-metadata",
      payload,
      { timeout: AI_TIMEOUT, signal },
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

  saveCapture: async (captureId: string, preview: AiSmartCapturePreview, createFolder: boolean) => {
    const res = await api.post<never, ApiResponse<{ note: Note }>>(
      "/ai/smart-capture/save", { captureId, preview, createFolder }, { timeout: AI_TIMEOUT },
    );
    return res.data.note;
  },

  getOrganizePlan: async (
    scope: { onlyUncategorized: boolean; folderId?: string; tag?: string; noteIds?: string[] },
  ): Promise<AiOrganizePlan> => {
    const res = await api.post<never, ApiResponse<AiOrganizePlan>>(
      "/ai/organize/plan",
      scope,
      { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  applyOrganizePlan: async (
    plan: Pick<AiOrganizePlan, "operationId"> & Partial<Pick<AiOrganizePlan, "moves" | "tagUpdates">>,
  ): Promise<{
    createdFolders: Folder[];
    movedCount: number;
    taggedCount: number;
    undoData: AiOrganizeUndoData;
    errors: AiOrganizeError[];
    applied: AiOrganizeAppliedItem[];
  }> => {
    const res = await api.post<
      never,
      ApiResponse<{
        createdFolders: Folder[];
        movedCount: number;
        taggedCount: number;
        undoData: AiOrganizeUndoData;
        errors: AiOrganizeError[];
        applied: AiOrganizeAppliedItem[];
      }>
    >("/ai/organize/apply", { plan }, { timeout: AI_TIMEOUT });
    return res.data;
  },

  undoOrganizePlan: async (
    undoData: AiOrganizeUndoData,
  ): Promise<{ restoredNotesCount: number; deletedFoldersCount: number; errors: AiOrganizeError[] }> => {
    const res = await api.post<
      never,
      ApiResponse<{ restoredNotesCount: number; deletedFoldersCount: number; errors: AiOrganizeError[] }>
    >("/ai/organize/undo", { undoData }, { timeout: AI_TIMEOUT });
    return res.data;
  },

  organizeHistory: async () => {
    const res = await api.get<never, ApiResponse<AiOrganizeHistoryItem[]>>("/ai/organize/history");
    return res.data;
  },

  assist: async (payload: {
    content: string;
    action: AiAssistAction;
    language?: string | null;
    diagramType?: string;
  }): Promise<AiAssistResult> => {
    const res = await api.post<
      never,
      ApiResponse<AiAssistResult>
    >("/ai/assist", payload, { timeout: AI_TIMEOUT });
    return res.data;
  },

  summarizeComments: async (noteId: string, scope: AiCommentScope): Promise<AiCommentSummary> => {
    const res = await api.post<never, ApiResponse<AiCommentSummary>>(
      "/ai/summarize-comments",
      { noteId, scope },
      { timeout: 180000 },
    );
    return res.data;
  },

  searchNotes: async (payload: { query?: string; noteId?: string; folderId?: string; tag?: string; limit?: number }) => {
    const res = await api.post<never, ApiResponse<{ sources: AiNoteSource[]; semanticAvailable: boolean }>>(
      "/ai/search", payload, { timeout: AI_TIMEOUT },
    );
    return res.data;
  },

  chat: async (
    query: string,
    history: Array<{ role: "user" | "assistant"; content: string }>,
    context: AiChatContext,
  ) =>
    api.post<never, ApiResponse<{ response: string; proposal?: AiChatProposal; sources?: AiNoteSource[] }>>(
      "/ai/chat", { query, history, ...context }, { timeout: 180000 },
    ),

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
