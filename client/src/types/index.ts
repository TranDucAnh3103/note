// Folder types
export interface Folder {
  _id: string;
  id: string;
  name: string;
  color: string;
  icon: string;
  order: number;
  notesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFolderInput {
  name: string;
  color?: string;
  icon?: string;
}

export interface UpdateFolderInput {
  name?: string;
  color?: string;
  icon?: string;
  order?: number;
}

// Note types
export type NoteFormat = "markdown" | "code" | "plain";
export type NoteViewMode = "grid" | "compact" | "comfortable" | "table";

export interface Note {
  _id: string;
  id: string;
  title: string;
  content: string;
  format?: NoteFormat;
  language?: string | null;
  preview: string;
  folderId: Folder | null;
  tags: string[];
  isPinned: boolean;
  isArchived: boolean;
  color: string | null;
  order: number;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  isAiProcessed?: boolean;
  summary?: string;
}

export interface TrashNoteSnapshot {
  _id: string;
  title: string;
  content: string;
  format?: NoteFormat;
  language?: string | null;
  folderId?: string | { _id: string; name?: string; color?: string } | null;
  tags?: string[];
  isPinned?: boolean;
  isArchived?: boolean;
  color?: string | null;
  order?: number;
  summary?: string;
  isAiProcessed?: boolean;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface NoteStats {
  activeCount: number;
  archivedCount: number;
  trashedCount: number;
  pinnedCount: number;
  totalCount: number;
  totalFolders: number;
  totalTags: number;
  trashRetentionDays: number;
  byMonth: Array<{ year: number; month: number; count: number }>;
  byFolder: Array<{ id: string; name: string; color: string; count: number }>;
  byFormat: {
    markdown: number;
    code: number;
    plain: number;
  };
}

export interface CreateNoteInput {
  title: string;
  content?: string;
  format?: NoteFormat;
  language?: string | null;
  folderId?: string | null;
  tags?: string[];
  color?: string;
}

export interface UpdateNoteInput {
  expectedUpdatedAt?: string;
  title?: string;
  content?: string;
  format?: NoteFormat;
  language?: string | null;
  folderId?: string | null;
  tags?: string[];
  color?: string;
  isPinned?: boolean;
  isArchived?: boolean;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
}

export interface PaginatedResponse<T> {
  notes: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface NotesQueryParams {
  folderId?: string;
  search?: string;
  tag?: string;
  isPinned?: boolean;
  isArchived?: boolean;
  isDeleted?: boolean;
  page?: number;
  limit?: number;
  sort?: string;
  order?: "asc" | "desc";
}

// UI types
export interface SidebarState {
  isOpen: boolean;
  activeFolder: string | null;
}

export type SortOption = {
  label: string;
  value: string;
  order: "asc" | "desc";
};

// Phase 3: Deep 9Router AI types
export interface AiProposedFolder {
  name: string;
  color: string;
  icon: string;
}

export interface AiMetadataSuggestion {
  suggestedTitle: string;
  format: NoteFormat;
  language: string | null;
  existingTags: string[];
  newTags: string[];
  recommendedFolderId: string | null;
  suggestedNewFolder: AiProposedFolder | null;
  reason: string;
}

export interface AiSmartCapturePreview {
  title: string;
  content: string;
  format: NoteFormat;
  language: string | null;
  tags: string[];
  folderId: string | null;
  newFolder: AiProposedFolder | null;
  summary: string;
  analyzedLength?: number;
}

export interface AiOrganizeNewFolder {
  tempKey: string;
  name: string;
  color: string;
  icon: string;
  reason: string;
}

export interface AiOrganizeMove {
  noteId: string;
  noteTitle: string;
  sourceFolderName: string;
  targetFolderId: string | null;
  targetFolderTempKey: string | null;
  targetFolderName: string;
  reason: string;
}

export interface AiOrganizeTagUpdate {
  noteId: string;
  noteTitle: string;
  addTags: string[];
  removeTags: string[];
}

export interface AiOrganizePlan {
  summary: string;
  newFolders: AiOrganizeNewFolder[];
  moves: AiOrganizeMove[];
  tagUpdates: AiOrganizeTagUpdate[];
  similarGroups: Array<{ topic: string; noteIds: string[]; titles: string[] }>;
  scannedCount: number;
  total: number;
  operationId: string | null;
}

export interface AiOrganizeUndoData {
  operationId: string;
}

export interface AiOrganizeError {
  noteId?: string;
  message: string;
}

export interface AiOrganizeAppliedItem {
  noteId: string;
  changedFolder: boolean;
  changedTags: boolean;
}

export interface AiOrganizeHistoryItem {
  _id: string;
  status: "applying" | "applied" | "undoing" | "undone";
  leaseUntil?: string;
  plan: { summary: string };
  result?: { movedCount: number; taggedCount: number };
}

export type AiCommentScope = "open" | "recent" | "all";

export interface AiCommentSummary {
  summary: string;
  highlights: string[];
  actionItems: string[];
  suggestedEdits: string;
  actionDetails: Array<{ text: string; commentIds: string[] }>;
  scannedCount: number;
  total: number;
}

export type AiAssistAction =
  | "explain-code"
  | "optimize-code"
  | "to-mermaid"
  | "extract-checklist"
  | "improve-note";

export interface AiAssistResult {
  action: AiAssistAction;
  result: string;
  addition?: string;
  diagram?: { code: string; caption: string };
  truncated?: boolean;
  items?: string[];
  replacements?: Array<{ quote: string; replacement: string; label: string }>;
}

export interface AiChatContext {
  scope: "free" | "note" | "library";
  noteId?: string;
  selection?: string;
}

export interface AiNoteSource {
  id: string;
  title: string;
  snippet: string;
  match: "keyword" | "semantic";
}

export interface AiChatActionChip {
  tool: string;
  summary: string;
}

export interface AiChatProposal {
  id: string;
  actions: {
    tool: "create_note" | "update_note" | "delete_note" | "create_folder";
    title: string;
    fields: Record<string, string | number | boolean | string[] | null>;
    folderName?: string | null;
    before?: Record<string, string | number | boolean | string[] | null>;
  }[];
}

// Phase 4: Public Sharing & Anchored Comments types
export type SharePermission = "view" | "comment";
export type CommentAnchorType = "note" | "text-quote" | "pin";
export type ShareReactionKey = "like" | "idea" | "love" | "fire";

export interface CommentAnchor {
  type: CommentAnchorType;
  blockIndex?: number | null;
  exact?: string | null;
  prefix?: string | null;
  suffix?: string | null;
  lineNumber?: number | null;
  xPercent?: number | null;
  yPercent?: number | null;
}

export interface ShareReactions {
  like: number;
  idea: number;
  love: number;
  fire: number;
}

export interface NoteShareInfo {
  _id: string;
  noteId: string;
  shareToken: string;
  isActive: boolean;
  permission: SharePermission;
  hasPasscode: boolean;
  expiresAt: string | null;
  allowReactions: boolean;
  allowRating: boolean;
  showAuthorName: boolean;
  viewCount: number;
  reactions: ShareReactions;
  createdAt: string;
  updatedAt: string;
}

export interface NoteCommentItem {
  _id: string;
  shareId: string;
  noteId: string;
  parentId: string | null;
  authorType: "guest" | "owner" | "user";
  authorName: string;
  content: string;
  rating: number | null;
  anchor: CommentAnchor;
  pinNumber: number | null;
  status: "open" | "resolved";
  isMine?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RatingSummary {
  average: number;
  count: number;
  distribution: Record<number, number>;
}

export interface PublicSharePayload {
  locked: boolean;
  note?: {
    _id: string;
    title: string;
    content: string;
    format: NoteFormat;
    language: string | null;
    tags: string[];
    color: string | null;
    folderName: string | null;
    folderColor: string | null;
    createdAt: string;
    updatedAt: string;
  };
  share: {
    shareToken: string;
    title?: string;
    permission: SharePermission;
    hasPasscode: boolean;
    expiresAt: string | null;
    allowReactions?: boolean;
    allowRating?: boolean;
    authorName: string | null;
    viewCount?: number;
    reactions?: ShareReactions;
  };
  comments?: NoteCommentItem[];
  ratingSummary?: RatingSummary;
}

// Phase 5 & 6: Templates, Revisions, Backlinks, Notifications
export interface NoteTemplateItem {
  _id: string;
  isBuiltIn?: boolean;
  name: string;
  description?: string;
  format: NoteFormat;
  language?: string | null;
  content: string;
  tags: string[];
  icon?: string;
  updatedAt?: string;
}

export interface NoteRevisionItem {
  _id: string;
  noteId: string;
  title: string;
  content: string;
  format: NoteFormat;
  language?: string | null;
  tags: string[];
  savedAt: string;
}

export interface NoteBacklinkItem {
  _id: string;
  title: string;
  format?: NoteFormat;
  folderId?: { _id: string; name: string; color: string } | null;
  updatedAt: string;
}

export interface NotificationItem {
  _id: string;
  type: "comment" | "reply" | "rating" | "reaction";
  noteId: string;
  noteTitle: string;
  commentId?: string | null;
  pinNumber?: number | null;
  actorName: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}
