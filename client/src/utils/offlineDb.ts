import type { Note, Folder } from "@/types";

const DB_NAME = "memostack-offline-v1";
const DB_VERSION = 1;
const NOTES_STORE = "notes_cache";
const QUEUE_STORE = "mutation_queue";

export interface OfflineMutation {
  id: string;
  type: "create-note" | "update-note" | "delete-note";
  payload: Record<string, unknown>;
  createdAt: number;
}

const openOfflineDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NOTES_STORE)) {
        db.createObjectStore(NOTES_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });

export const cacheNotesSnapshot = async (
  notes: Note[],
  folders?: Folder[],
): Promise<void> => {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(NOTES_STORE, "readwrite");
    const store = tx.objectStore(NOTES_STORE);
    store.put({
      key: "latest_notes",
      notes: notes.slice(0, 120),
      folders: folders || [],
      cachedAt: Date.now(),
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal in private browsing or unsupported environments
  }
};

export const readCachedNotesSnapshot = async (): Promise<{
  notes: Note[];
  folders: Folder[];
  cachedAt: number;
} | null> => {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(NOTES_STORE, "readonly");
    const store = tx.objectStore(NOTES_STORE);
    const req = store.get("latest_notes");
    const record = await new Promise<
      { key: string; notes: Note[]; folders: Folder[]; cachedAt: number } | undefined
    >((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record) return null;
    return {
      notes: record.notes || [],
      folders: record.folders || [],
      cachedAt: record.cachedAt || 0,
    };
  } catch {
    return null;
  }
};

export const queueOfflineMutation = async (
  mutation: Omit<OfflineMutation, "id" | "createdAt">,
): Promise<OfflineMutation | null> => {
  try {
    const entry: OfflineMutation = {
      ...mutation,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
    };
    const db = await openOfflineDb();
    const tx = db.transaction(QUEUE_STORE, "readwrite");
    tx.objectStore(QUEUE_STORE).put(entry);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return entry;
  } catch {
    return null;
  }
};

export const getPendingMutations = async (): Promise<OfflineMutation[]> => {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(QUEUE_STORE, "readonly");
    const req = tx.objectStore(QUEUE_STORE).getAll();
    const list = await new Promise<OfflineMutation[]>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result || []) as OfflineMutation[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return list.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
};

export const removePendingMutation = async (id: string): Promise<void> => {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(QUEUE_STORE, "readwrite");
    tx.objectStore(QUEUE_STORE).delete(id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
};
