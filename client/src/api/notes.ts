import api from "./client";
import type {
  Note,
  CreateNoteInput,
  UpdateNoteInput,
  NotesQueryParams,
  ApiResponse,
  PaginatedResponse,
  NoteStats,
  TrashNoteSnapshot,
  NoteBacklinkItem,
  NoteRevisionItem,
} from "@/types";

export function plainNoteTitle(title: string): string {
  // Older versions stored escaped ampersands in note titles.
  return title.replace(/&(?:amp;)+/g, "&");
}

function normalizeNoteTitle(note: Note): Note {
  const title = plainNoteTitle(note.title);
  return title === note.title ? note : { ...note, title };
}

export const noteApi = {
  // Get all notes with filters
  getAll: async (
    params?: NotesQueryParams,
  ): Promise<PaginatedResponse<Note>> => {
    const response = await api.get<never, ApiResponse<PaginatedResponse<Note>>>(
      "/notes",
      {
        params,
      },
    );
    return { ...response.data, notes: response.data.notes.map(normalizeNoteTitle) };
  },

  // Get note by ID
  getById: async (id: string): Promise<Note> => {
    const response = await api.get<never, ApiResponse<Note>>(`/notes/${id}`);
    return normalizeNoteTitle(response.data);
  },

  // Create note
  create: async (data: CreateNoteInput): Promise<Note> => {
    const response = await api.post<never, ApiResponse<Note>>("/notes", data);
    return normalizeNoteTitle(response.data);
  },

  // Update note
  update: async (id: string, data: UpdateNoteInput): Promise<Note> => {
    const response = await api.put<never, ApiResponse<Note>>(
      `/notes/${id}`,
      data,
    );
    return normalizeNoteTitle(response.data);
  },

  // Delete note
  delete: async (id: string): Promise<void> => {
    await api.delete(`/notes/${id}`);
  },

  // Toggle pin
  togglePin: async (id: string): Promise<Note> => {
    const response = await api.patch<never, ApiResponse<Note>>(
      `/notes/${id}/pin`,
    );
    return response.data;
  },

  // Toggle archive
  toggleArchive: async (id: string): Promise<Note> => {
    const response = await api.patch<never, ApiResponse<Note>>(
      `/notes/${id}/archive`,
    );
    return response.data;
  },

  // Get all tags
  getTags: async (): Promise<string[]> => {
    const response = await api.get<never, ApiResponse<string[]>>("/notes/tags");
    return response.data;
  },

  // Delete a tag from all notes
  deleteTag: async (
    tag: string,
  ): Promise<{ modifiedCount: number; message: string }> => {
    const response = await api.delete<
      never,
      ApiResponse<{ modifiedCount: number; message: string }>
    >(`/notes/tags/${encodeURIComponent(tag)}`);
    return response.data;
  },

  // Rename a tag globally
  renameTag: async (
    oldTag: string,
    newTag: string,
  ): Promise<{ modifiedCount: number; message: string }> => {
    const response = await api.patch<
      never,
      ApiResponse<{ modifiedCount: number; message: string }>
    >("/notes/tags/rename", { oldTag, newTag });
    return response.data;
  },

  // Move notes to folder
  moveToFolder: async (
    noteIds: string[],
    folderId: string | null,
  ): Promise<Note[]> => {
    const response = await api.patch<never, ApiResponse<Note[]>>(
      "/notes/move",
      {
        noteIds,
        folderId,
      },
    );
    return response.data;
  },

  // Bulk delete notes
  bulkDelete: async (noteIds: string[]): Promise<{ deletedCount: number }> => {
    const response = await api.post<
      never,
      ApiResponse<{ deletedCount: number }>
    >("/notes/bulk-delete", { noteIds });
    return response.data;
  },

  // Empty trash
  emptyTrash: async (): Promise<{
    deletedCount: number;
    deletedNotes: TrashNoteSnapshot[];
  }> => {
    const response = await api.delete<
      never,
      ApiResponse<{ deletedCount: number; deletedNotes: TrashNoteSnapshot[] }>
    >("/notes/trash/empty");
    return response.data;
  },

  // Restore note
  restore: async (id: string): Promise<Note> => {
    const response = await api.patch<never, ApiResponse<Note>>(
      `/notes/${id}/restore`,
    );
    return response.data;
  },

  // Bulk restore notes from trash
  bulkRestore: async (
    noteIds: string[],
  ): Promise<{ restoredCount: number; notes: Note[] }> => {
    const response = await api.post<
      never,
      ApiResponse<{ restoredCount: number; notes: Note[] }>
    >("/notes/trash/restore-bulk", { noteIds });
    return response.data;
  },

  // Permanently delete single note from trash
  permanentDelete: async (
    id: string,
  ): Promise<{ deletedCount: number; deletedNotes: TrashNoteSnapshot[] }> => {
    const response = await api.delete<
      never,
      ApiResponse<{ deletedCount: number; deletedNotes: TrashNoteSnapshot[] }>
    >(`/notes/${id}/permanent`);
    return response.data;
  },

  // Permanently delete multiple notes from trash
  permanentDeleteBulk: async (
    noteIds: string[],
  ): Promise<{ deletedCount: number; deletedNotes: TrashNoteSnapshot[] }> => {
    const response = await api.post<
      never,
      ApiResponse<{ deletedCount: number; deletedNotes: TrashNoteSnapshot[] }>
    >("/notes/trash/permanent-delete", { noteIds });
    return response.data;
  },

  // Undo permanent delete (re-inserts snapshots into trash)
  undoPermanentDelete: async (
    notes: TrashNoteSnapshot[],
  ): Promise<{ restoredCount: number; notes: Note[] }> => {
    const response = await api.post<
      never,
      ApiResponse<{ restoredCount: number; notes: Note[] }>
    >("/notes/trash/undo-delete", { notes });
    return response.data;
  },

  // Get exact note/folder/tag statistics
  getStats: async (): Promise<NoteStats> => {
    const response = await api.get<never, ApiResponse<NoteStats>>(
      "/notes/stats",
    );
    return response.data;
  },

  // Bulk archive / unarchive
  bulkArchive: async (
    noteIds: string[],
    isArchived: boolean,
  ): Promise<{ modifiedCount: number }> => {
    const response = await api.post<never, ApiResponse<{ modifiedCount: number }>>(
      "/notes/bulk-archive",
      { noteIds, isArchived },
    );
    return response.data;
  },

  // Bulk add / remove tags
  bulkTag: async (
    noteIds: string[],
    addTags: string[],
    removeTags: string[] = [],
  ): Promise<{ modifiedCount: number }> => {
    const response = await api.post<never, ApiResponse<{ modifiedCount: number }>>(
      "/notes/bulk-tag",
      { noteIds, addTags, removeTags },
    );
    return response.data;
  },

  // Backlinks pointing to this note via [[Wiki-link]]
  getBacklinks: async (id: string): Promise<NoteBacklinkItem[]> => {
    const response = await api.get<never, ApiResponse<NoteBacklinkItem[]>>(
      `/notes/${id}/backlinks`,
    );
    return response.data;
  },

  // Revision history
  getRevisions: async (id: string): Promise<NoteRevisionItem[]> => {
    const response = await api.get<never, ApiResponse<NoteRevisionItem[]>>(
      `/notes/${id}/revisions`,
    );
    return response.data;
  },

  // Restore revision
  restoreRevision: async (id: string, revisionId: string, expectedUpdatedAt: string): Promise<Note> => {
    const response = await api.post<never, ApiResponse<Note>>(
      `/notes/${id}/revisions/${revisionId}/restore`,
      { expectedUpdatedAt },
    );
    return normalizeNoteTitle(response.data);
  },

  // Download full notes backup as ZIP
  downloadBackupZip: async (): Promise<void> => {
    const blobData = await api.get<never, Blob>("/notes/export-archive", {
      responseType: "blob",
      timeout: 60000,
    });
    const blob =
      blobData instanceof Blob
        ? blobData
        : new Blob([blobData], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `memostack-backup-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};
