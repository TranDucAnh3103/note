import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { shareApi } from "@/api/shares";
import { useAuthStore } from "@/store/authStore";
import type { CommentAnchor, SharePermission } from "@/types";

export const NOTE_SHARE_QUERY_KEY = ["note-share"];

export const useNoteShare = (noteId: string) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
    queryFn: () => shareApi.getByNote(noteId),
    enabled: isAuthenticated && Boolean(noteId),
  });
};

export const useUpsertNoteShare = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      isActive?: boolean;
      permission?: SharePermission;
      passcode?: string;
      clearPasscode?: boolean;
      expiresAt?: string | null;
      allowReactions?: boolean;
      allowRating?: boolean;
      showAuthorName?: boolean;
    }) => shareApi.upsert(noteId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useRegenerateShareToken = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => shareApi.regenerateToken(noteId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
      toast.success("Đã tạo liên kết chia sẻ mới");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useRevokeNoteShare = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => shareApi.revoke(noteId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
      toast.success("Đã tắt liên kết chia sẻ");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useCreateOwnerComment = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      content: string;
      parentId?: string | null;
      anchor?: CommentAnchor;
    }) => shareApi.createOwnerComment(noteId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useUpdateCommentStatus = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      commentId,
      status,
    }: {
      commentId: string;
      status: "open" | "resolved";
    }) => shareApi.updateCommentStatus(noteId, commentId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};

export const useDeleteOwnerComment = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) =>
      shareApi.deleteOwnerComment(noteId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [...NOTE_SHARE_QUERY_KEY, noteId],
      });
      toast.success("Đã xóa bình luận");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
};
