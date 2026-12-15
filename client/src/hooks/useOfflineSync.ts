import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { noteApi } from "@/api/notes";
import { useAuthStore } from "@/store/authStore";
import {
  getPendingMutations,
  removePendingMutation,
} from "@/utils/offlineDb";
import type { CreateNoteInput, UpdateNoteInput } from "@/types";
import {
  NOTES_QUERY_KEY,
  NOTE_STATS_QUERY_KEY,
  TAGS_QUERY_KEY,
} from "./useNotes";
import { FOLDERS_QUERY_KEY } from "./useFolders";

export const useOfflineSync = () => {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPendingCount = useCallback(async () => {
    const queue = await getPendingMutations();
    setPendingCount(queue.length);
  }, []);

  const syncNow = useCallback(async () => {
    if (!isAuthenticated || !navigator.onLine || isSyncing) return;
    const queue = await getPendingMutations();
    if (queue.length === 0) {
      setPendingCount(0);
      return;
    }

    setIsSyncing(true);
    let synced = 0;
    try {
      for (const item of queue) {
        try {
          if (item.type === "create-note") {
            await noteApi.create(item.payload as unknown as CreateNoteInput);
          } else if (item.type === "update-note") {
            const { id, data } = item.payload as {
              id: string;
              data: UpdateNoteInput;
            };
            await noteApi.update(id, data);
          } else if (item.type === "delete-note") {
            const { id } = item.payload as { id: string };
            await noteApi.delete(id);
          }
          await removePendingMutation(item.id);
          synced += 1;
        } catch {
          // Stop on transient failure and retry next reconnect
          break;
        }
      }

      if (synced > 0) {
        queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: TAGS_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: NOTE_STATS_QUERY_KEY });
        toast.success(`Đã đồng bộ ${synced} thay đổi ngoại tuyến`);
      }
    } finally {
      await refreshPendingCount();
      setIsSyncing(false);
    }
  }, [isAuthenticated, isSyncing, queryClient, refreshPendingCount]);

  useEffect(() => {
    refreshPendingCount();

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleQueueUpdated = () => {
      refreshPendingCount();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("memostack-offline-queue-updated", handleQueueUpdated);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(
        "memostack-offline-queue-updated",
        handleQueueUpdated,
      );
    };
  }, [refreshPendingCount, syncNow]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    syncNow,
  };
};
