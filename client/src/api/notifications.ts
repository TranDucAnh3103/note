import api from "./client";
import type { ApiResponse, NotificationItem } from "@/types";

export const notificationApi = {
  getAll: async (): Promise<{
    notifications: NotificationItem[];
    unreadCount: number;
  }> => {
    const res = await api.get<
      never,
      ApiResponse<{ notifications: NotificationItem[]; unreadCount: number }>
    >("/notifications");
    return res.data;
  },

  markAsRead: async (id: string): Promise<NotificationItem> => {
    const res = await api.patch<never, ApiResponse<NotificationItem>>(
      `/notifications/${id}/read`,
    );
    return res.data;
  },

  markAllAsRead: async (): Promise<{ modifiedCount: number }> => {
    const res = await api.patch<never, ApiResponse<{ modifiedCount: number }>>(
      "/notifications/read-all",
    );
    return res.data;
  },

  delete: async (id: string): Promise<{ deletedId: string }> => {
    const res = await api.delete<never, ApiResponse<{ deletedId: string }>>(
      `/notifications/${id}`,
    );
    return res.data;
  },
};
