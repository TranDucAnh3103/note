import api from "./client";
import type {
  ApiResponse,
  CommentAnchor,
  NoteCommentItem,
  NoteShareInfo,
  PublicSharePayload,
  RatingSummary,
  SharePermission,
  ShareReactionKey,
  ShareReactions,
} from "@/types";

export const shareApi = {
  // --- Owner (protected) ---
  getByNote: async (
    noteId: string,
  ): Promise<{
    share: NoteShareInfo | null;
    comments: NoteCommentItem[];
    ratingSummary: RatingSummary;
  }> => {
    const res = await api.get<
      never,
      ApiResponse<{
        share: NoteShareInfo | null;
        comments: NoteCommentItem[];
        ratingSummary: RatingSummary;
      }>
    >(`/shares/note/${noteId}`);
    return res.data;
  },

  upsert: async (
    noteId: string,
    payload: {
      isActive?: boolean;
      permission?: SharePermission;
      passcode?: string;
      clearPasscode?: boolean;
      expiresAt?: string | null;
      allowReactions?: boolean;
      allowRating?: boolean;
      showAuthorName?: boolean;
    },
  ): Promise<NoteShareInfo> => {
    const res = await api.put<never, ApiResponse<NoteShareInfo>>(
      `/shares/note/${noteId}`,
      payload,
    );
    return res.data;
  },

  regenerateToken: async (noteId: string): Promise<NoteShareInfo> => {
    const res = await api.post<never, ApiResponse<NoteShareInfo>>(
      `/shares/note/${noteId}/regenerate`,
    );
    return res.data;
  },

  revoke: async (noteId: string): Promise<NoteShareInfo> => {
    const res = await api.delete<never, ApiResponse<NoteShareInfo>>(
      `/shares/note/${noteId}`,
    );
    return res.data;
  },

  createOwnerComment: async (
    noteId: string,
    payload: {
      content: string;
      parentId?: string | null;
      anchor?: CommentAnchor;
    },
  ): Promise<NoteCommentItem> => {
    const res = await api.post<never, ApiResponse<NoteCommentItem>>(
      `/shares/note/${noteId}/comments`,
      payload,
    );
    return res.data;
  },

  updateCommentStatus: async (
    noteId: string,
    commentId: string,
    status: "open" | "resolved",
  ): Promise<NoteCommentItem> => {
    const res = await api.patch<never, ApiResponse<NoteCommentItem>>(
      `/shares/note/${noteId}/comments/${commentId}/status`,
      { status },
    );
    return res.data;
  },

  deleteOwnerComment: async (
    noteId: string,
    commentId: string,
  ): Promise<{ deletedId: string }> => {
    const res = await api.delete<never, ApiResponse<{ deletedId: string }>>(
      `/shares/note/${noteId}/comments/${commentId}`,
    );
    return res.data;
  },

  // --- Public (no login required) ---
  getPublic: async (
    shareToken: string,
    options?: {
      accessToken?: string | null;
      guestToken?: string | null;
      countView?: boolean;
    },
  ): Promise<PublicSharePayload> => {
    const headers: Record<string, string> = {};
    if (options?.accessToken) {
      headers["x-share-access"] = options.accessToken;
    }
    if (options?.guestToken) {
      headers["x-guest-token"] = options.guestToken;
    }
    const res = await api.get<never, ApiResponse<PublicSharePayload>>(
      `/public/shares/${shareToken}`,
      {
        headers,
        params:
          options?.countView === false ? { countView: "false" } : undefined,
      },
    );
    return res.data;
  },

  unlockPublic: async (
    shareToken: string,
    passcode: string,
  ): Promise<{ accessToken: string }> => {
    const res = await api.post<never, ApiResponse<{ accessToken: string }>>(
      `/public/shares/${shareToken}/unlock`,
      { passcode },
    );
    return res.data;
  },

  createPublicComment: async (
    shareToken: string,
    payload: {
      authorName?: string;
      content: string;
      rating?: number | null;
      parentId?: string | null;
      anchor?: CommentAnchor;
      guestToken?: string | null;
      website?: string;
    },
    accessToken?: string | null,
  ): Promise<{ comment: NoteCommentItem; guestToken: string | null }> => {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers["x-share-access"] = accessToken;
    }
    const res = await api.post<
      never,
      ApiResponse<{ comment: NoteCommentItem; guestToken: string | null }>
    >(`/public/shares/${shareToken}/comments`, payload, { headers });
    return res.data;
  },

  updateGuestComment: async (
    shareToken: string,
    commentId: string,
    content: string,
    guestToken: string,
  ): Promise<NoteCommentItem> => {
    const res = await api.patch<never, ApiResponse<NoteCommentItem>>(
      `/public/shares/${shareToken}/comments/${commentId}`,
      { content, guestToken },
      { headers: { "x-guest-token": guestToken } },
    );
    return res.data;
  },

  deleteGuestComment: async (
    shareToken: string,
    commentId: string,
    guestToken: string,
  ): Promise<{ deletedId: string }> => {
    const res = await api.delete<never, ApiResponse<{ deletedId: string }>>(
      `/public/shares/${shareToken}/comments/${commentId}`,
      { headers: { "x-guest-token": guestToken } },
    );
    return res.data;
  },

  togglePublicReaction: async (
    shareToken: string,
    reaction: ShareReactionKey,
    action: "add" | "remove" = "add",
    accessToken?: string | null,
  ): Promise<{ reactions: ShareReactions }> => {
    const headers: Record<string, string> = {};
    if (accessToken) {
      headers["x-share-access"] = accessToken;
    }
    const res = await api.post<never, ApiResponse<{ reactions: ShareReactions }>>(
      `/public/shares/${shareToken}/reactions`,
      { reaction, action },
      { headers },
    );
    return res.data;
  },
};
