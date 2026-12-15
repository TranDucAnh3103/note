import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Heart,
  MessageSquare,
  Star,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks";
import { formatSmartDate } from "@/utils/date";
import type { NotificationItem } from "@/types";
import { cn } from "@/lib/utils";

export default function NotificationBell() {
  const navigate = useNavigate();
  const { data } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteNotification = useDeleteNotification();

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  const handleOpenNotification = (item: NotificationItem) => {
    if (!item.isRead) {
      markRead.mutate(item._id);
    }
    const query = item.commentId
      ? `?comment=${encodeURIComponent(item.commentId)}`
      : "";
    navigate(`/notes/${item.noteId}${query}`);
  };

  const renderIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "rating":
        return <Star className="h-4 w-4 text-[var(--animal-warning)]" />;
      case "reaction":
        return <Heart className="h-4 w-4 text-[var(--animal-error)]" />;
      default:
        return (
          <MessageSquare className="h-4 w-4 text-[var(--animal-primary)]" />
        );
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Thông báo"
          className="relative"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--animal-error)] text-white text-[10px] font-black leading-[18px] text-center tabular-nums">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-80 sm:w-96 p-0 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--animal-bg-secondary)]/55">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--animal-text)]">
            <Bell className="h-3.5 w-3.5 text-[var(--animal-primary)]" />
            <span className="tabular-nums">Thông báo ({unreadCount})</span>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] hover:bg-card transition-colors"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Đọc tất cả</span>
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />

        <div className="max-h-[360px] overflow-y-auto overscroll-contain divide-y divide-[var(--animal-border-subtle)]/50">
          {notifications.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs font-semibold text-[var(--animal-text-muted)]">
              Chưa có thông báo tương tác nào từ ghi chú chia sẻ.
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item._id}
                className={cn(
                  "flex items-start gap-2.5 px-3.5 py-2.5 transition-colors",
                  !item.isRead && "bg-[var(--animal-primary-bg)]/45",
                )}
              >
                <span className="mt-0.5 shrink-0">{renderIcon(item.type)}</span>
                <button
                  type="button"
                  onClick={() => handleOpenNotification(item)}
                  className="flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-primary)] rounded-[8px]"
                >
                  <p className="text-xs font-bold text-[var(--animal-text)] truncate">
                    {item.noteTitle}
                  </p>
                  <p className="text-xs text-[var(--animal-text-body)] line-clamp-2 mt-0.5">
                    {item.message}
                  </p>
                  <p className="text-[10px] font-semibold text-[var(--animal-text-muted)] mt-1">
                    {formatSmartDate(item.createdAt)}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label="Xóa thông báo"
                  onClick={() => deleteNotification.mutate(item._id)}
                  className="p-1 rounded-full text-[var(--animal-text-muted)] hover:text-[var(--animal-error)] hover:bg-[var(--animal-error)]/10 transition-colors shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
