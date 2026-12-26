import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { noteApi } from "@/api/notes";
import type {
  CreateNoteInput,
  UpdateNoteInput,
  NotesQueryParams,
  TrashNoteSnapshot,
} from "@/types";
import toast from "react-hot-toast";
import { FOLDERS_QUERY_KEY } from "./useFolders";
import { useAuthStore } from "@/store/authStore";
import {
  cacheNotesSnapshot,
  queueOfflineMutation,
  readCachedNotesSnapshot,
} from "@/utils/offlineDb";

export const NOTES_QUERY_KEY = ["notes"];
export const TAGS_QUERY_KEY = ["tags"];
export const NOTE_STATS_QUERY_KEY = ["notes", "stats"];

const invalidateNoteCollections = (
  queryClient: ReturnType<typeof useQueryClient>,
) => {
  queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: NOTE_STATS_QUERY_KEY });
};

export const useNotes = (params?: NotesQueryParams) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...NOTES_QUERY_KEY, params],
    queryFn: async () => {
      try {
        const res = await noteApi.getAll(params);
        if (
          !params?.isDeleted &&
          !params?.isArchived &&
          !params?.search &&
          (params?.page || 1) === 1
        ) {
          cacheNotesSnapshot(res.notes).catch(() => {});
        }
        return res;
      } catch (err) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const cached = await readCachedNotesSnapshot();
          if (cached) {
            return {
              notes: cached.notes,
              pagination: {
                total: cached.notes.length,
                page: 1,
                limit: cached.notes.length || 24,
                totalPages: 1,
                hasMore: false,
              },
            };
          }
        }
        throw err;
      }
    },
    enabled: isAuthenticated,
  });
};

export const useNoteStats = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: NOTE_STATS_QUERY_KEY,
    queryFn: noteApi.getStats,
    enabled: isAuthenticated,
  });
};

export const useInfiniteNotes = (params?: Omit<NotesQueryParams, "page">) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useInfiniteQuery({
    queryKey: [...NOTES_QUERY_KEY, "infinite", params],
    queryFn: ({ pageParam = 1 }) =>
      noteApi.getAll({ ...params, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
    initialPageParam: 1,
    enabled: isAuthenticated,
  });
};

export const useNote = (id: string) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...NOTES_QUERY_KEY, id],
    queryFn: () => noteApi.getById(id),
    enabled: isAuthenticated && !!id,
  });
};

export const useTags = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: TAGS_QUERY_KEY,
    queryFn: noteApi.getTags,
    enabled: isAuthenticated,
  });
};

export const useCreateNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateNoteInput) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await queueOfflineMutation({
          type: "create-note",
          payload: data as unknown as Record<string, unknown>,
        });
        window.dispatchEvent(new Event("memostack-offline-queue-updated"));
        return {
          _id: `offline-${Date.now()}`,
          id: `offline-${Date.now()}`,
          title: data.title,
          content: data.content || "",
          format: data.format || "markdown",
          language: data.language || null,
          preview: (data.content || "").slice(0, 150),
          folderId: null,
          tags: data.tags || [],
          isPinned: false,
          isArchived: false,
          color: data.color || null,
          order: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      return noteApi.create(data);
    },
    onSuccess: (created) => {
      invalidateNoteCollections(queryClient);
      if (String(created._id).startsWith("offline-")) {
        toast.success("Đang ngoại tuyến: đã lưu ghi chú vào hàng đợi đồng bộ");
      } else {
        toast.success("Đã tạo ghi chú");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useUpdateNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateNoteInput }) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        if (data.expectedUpdatedAt) {
          throw new Error("Hãy kết nối mạng để đối chiếu phiên bản ghi chú trước khi lưu.");
        }
        await queueOfflineMutation({
          type: "update-note",
          payload: { id, data },
        });
        window.dispatchEvent(new Event("memostack-offline-queue-updated"));
        return {
          _id: id,
          id,
          title: data.title || "",
          content: data.content || "",
          preview: (data.content || "").slice(0, 150),
          folderId: null,
          tags: data.tags || [],
          isPinned: Boolean(data.isPinned),
          isArchived: Boolean(data.isArchived),
          color: data.color || null,
          order: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
      return noteApi.update(id, data);
    },
    onSuccess: (updated, variables) => {
      invalidateNoteCollections(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, variables.id],
      });
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, variables.id, "revisions"],
      });
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, variables.id, "backlinks"],
      });
      if (typeof navigator !== "undefined" && !navigator.onLine && updated) {
        toast.success("Đang ngoại tuyến: thay đổi sẽ đồng bộ khi có mạng");
      } else {
        toast.success("Đã cập nhật ghi chú");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => noteApi.delete(id),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
      toast.success("Đã chuyển vào thùng rác");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useRestoreNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => noteApi.restore(id),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkRestoreNotes = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (noteIds: string[]) => noteApi.bulkRestore(noteIds),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const usePermanentDeleteNote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => noteApi.permanentDelete(id),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const usePermanentDeleteBulk = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (noteIds: string[]) => noteApi.permanentDeleteBulk(noteIds),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useEmptyTrash = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => noteApi.emptyTrash(),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useUndoPermanentDelete = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notes: TrashNoteSnapshot[]) =>
      noteApi.undoPermanentDelete(notes),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useTogglePin = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => noteApi.togglePin(id),
    onSuccess: (note) => {
      invalidateNoteCollections(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, note._id],
      });
      toast.success(note.isPinned ? "Đã ghim ghi chú" : "Đã bỏ ghim");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useToggleArchive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => noteApi.toggleArchive(id),
    onSuccess: (note) => {
      invalidateNoteCollections(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, note._id],
      });
      toast.success(note.isArchived ? "Đã lưu trữ ghi chú" : "Đã bỏ lưu trữ");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useMoveNotes = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      noteIds,
      folderId,
    }: {
      noteIds: string[];
      folderId: string | null;
    }) => noteApi.moveToFolder(noteIds, folderId),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
      toast.success("Đã di chuyển ghi chú");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkDeleteNotes = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (noteIds: string[]) => noteApi.bulkDelete(noteIds),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useDeleteTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (tag: string) => noteApi.deleteTag(tag),
    onSuccess: (result) => {
      invalidateNoteCollections(queryClient);
      toast.success(`Đã xóa thẻ "${result.message.split('"')[1]}"`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useRenameTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ oldTag, newTag }: { oldTag: string; newTag: string }) =>
      noteApi.renameTag(oldTag, newTag),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
      toast.success("Đã đổi tên thẻ");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkArchiveNotes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      noteIds,
      isArchived,
    }: {
      noteIds: string[];
      isArchived: boolean;
    }) => noteApi.bulkArchive(noteIds, isArchived),
    onSuccess: (_res, vars) => {
      invalidateNoteCollections(queryClient);
      toast.success(
        vars.isArchived
          ? "Đã lưu trữ các ghi chú đã chọn"
          : "Đã bỏ lưu trữ các ghi chú đã chọn",
      );
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useBulkTagNotes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      noteIds,
      addTags,
      removeTags,
    }: {
      noteIds: string[];
      addTags: string[];
      removeTags?: string[];
    }) => noteApi.bulkTag(noteIds, addTags, removeTags),
    onSuccess: () => {
      invalidateNoteCollections(queryClient);
      toast.success("Đã cập nhật thẻ hàng loạt");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

export const useNoteBacklinks = (id: string) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...NOTES_QUERY_KEY, id, "backlinks"],
    queryFn: () => noteApi.getBacklinks(id),
    enabled: isAuthenticated && Boolean(id),
  });
};

export const useNoteRevisions = (id: string, enabled = true) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...NOTES_QUERY_KEY, id, "revisions"],
    queryFn: () => noteApi.getRevisions(id),
    enabled: isAuthenticated && Boolean(id) && enabled,
  });
};

export const useRestoreNoteRevision = (noteId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ revisionId, expectedUpdatedAt }: { revisionId: string; expectedUpdatedAt: string }) =>
      noteApi.restoreRevision(noteId, revisionId, expectedUpdatedAt),
    onSuccess: (restored) => {
      queryClient.setQueryData([...NOTES_QUERY_KEY, noteId], restored);
      invalidateNoteCollections(queryClient);
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, noteId],
      });
      queryClient.invalidateQueries({
        queryKey: [...NOTES_QUERY_KEY, noteId, "revisions"],
      });
      toast.success("Đã khôi phục phiên bản ghi chú");
    },
    onError: (error: Error) => {
      void queryClient.invalidateQueries({ queryKey: [...NOTES_QUERY_KEY, noteId] });
      toast.error(error.message);
    },
  });
};
