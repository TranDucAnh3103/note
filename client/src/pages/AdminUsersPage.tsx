import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, UserX, UserCheck, Shield } from "lucide-react";
import { authApi } from "@/api/auth";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Badge,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/AlertDialog";
import toast from "react-hot-toast";
import { useI18n } from "@/hooks";
import { useAuthStore } from "@/store/authStore";

interface AdminUserRow {
  _id: string;
  username: string;
  email: string;
  role: string;
  status: string;
}

type PendingAction = {
  type: "status" | "role";
  user: AdminUserRow;
} | null;

export default function AdminUsersPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const { t } = useI18n();

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const loadUsers = useCallback(async () => {
    try {
      const res: any = await authApi.getUsers();
      if (res?.success && Array.isArray(res.data)) {
        setUsers(res.data);
      }
    } catch {
      toast.error(t("admin.error_load"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    loadUsers();
  }, [isAdmin, loadUsers]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <EmptyState
          icon="shield"
          title={t("common.no_permission")}
          action={{
            label: t("app.home"),
            onClick: () => navigate("/"),
          }}
        />
      </div>
    );
  }

  const executeAction = async () => {
    if (!pendingAction || submitting) return;
    setSubmitting(true);
    const { type, user } = pendingAction;

    try {
      if (type === "status") {
        const newStatus = user.status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
        await authApi.updateUser(user._id, { status: newStatus });
        toast.success(t("admin.status_update_success"));
      } else {
        const newRole = user.role === "admin" ? "user" : "admin";
        await authApi.updateUser(user._id, { role: newRole });
        toast.success(t("admin.role_update_success"));
      }
      setPendingAction(null);
      loadUsers();
    } catch {
      toast.error(
        type === "status"
          ? t("admin.status_update_error")
          : t("admin.role_update_error"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-animal-fade-in">
      <AlertDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("common.confirm")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.type === "status"
                ? `Bạn có chắc muốn ${pendingAction.user.status === "ACTIVE" ? "khóa" : "mở khóa"} tài khoản "${pendingAction.user.username}"?`
                : `Bạn có chắc muốn ${pendingAction?.user.role === "admin" ? "hủy quyền Admin" : "cấp quyền Admin"} cho "${pendingAction?.user.username}"?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction onClick={executeAction} disabled={submitting}>
              {submitting ? "Đang xử lý..." : t("common.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-[16px] bg-[var(--animal-primary-bg)]">
          <Users className="h-6 w-6 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)]">
          {t("admin.users")}
        </h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("admin.users_list")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} variant="rect" className="h-14" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <EmptyState bordered={false} title={t("admin.empty")} />
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {users.map((u) => {
                  const isSelf = u._id === currentUser?._id;
                  return (
                    <div
                      key={u._id}
                      className="rounded-[18px] border-[1.5px] border-[var(--animal-border-subtle)] bg-[var(--animal-bg)]/60 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--animal-text)] truncate">
                            {u.username}
                          </p>
                          <p className="text-xs text-[var(--animal-text-muted)] truncate">
                            {u.email}
                          </p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <Badge
                            variant={
                              u.role === "admin" ? "default" : "secondary"
                            }
                          >
                            {u.role}
                          </Badge>
                          <Badge
                            variant={
                              u.status === "ACTIVE" ? "success" : "destructive"
                            }
                          >
                            {u.status}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isSelf}
                          onClick={() =>
                            setPendingAction({ type: "role", user: u })
                          }
                          className="flex-1 gap-1.5"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {u.role === "admin"
                            ? t("admin.remove_admin")
                            : t("admin.make_admin")}
                        </Button>
                        <Button
                          variant={
                            u.status === "ACTIVE" ? "destructive" : "outline"
                          }
                          size="sm"
                          disabled={isSelf}
                          onClick={() =>
                            setPendingAction({ type: "status", user: u })
                          }
                          className="flex-1 gap-1.5"
                        >
                          {u.status === "ACTIVE" ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              {t("admin.block")}
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              {t("admin.unblock")}
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-[var(--animal-bg-secondary)] text-[var(--animal-text-muted)]">
                    <tr>
                      <th scope="col" className="px-4 py-3 rounded-l-[14px]">
                        {t("admin.name")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("admin.email")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("admin.role")}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        {t("admin.status")}
                      </th>
                      <th scope="col" className="px-4 py-3 rounded-r-[14px]">
                        {t("admin.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const isSelf = u._id === currentUser?._id;
                      return (
                        <tr
                          key={u._id}
                          className="border-b border-[var(--animal-border-subtle)] last:border-0"
                        >
                          <td className="px-4 py-3.5 font-bold text-[var(--animal-text)]">
                            {u.username}
                          </td>
                          <td className="px-4 py-3.5 text-[var(--animal-text-body)]">
                            {u.email}
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              variant={
                                u.role === "admin" ? "default" : "secondary"
                              }
                            >
                              {u.role}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge
                              variant={
                                u.status === "ACTIVE"
                                  ? "success"
                                  : "destructive"
                              }
                            >
                              {u.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="icon-sm"
                                disabled={isSelf}
                                aria-label={
                                  u.role === "admin"
                                    ? `${t("admin.remove_admin")} ${u.username}`
                                    : `${t("admin.make_admin")} ${u.username}`
                                }
                                onClick={() =>
                                  setPendingAction({ type: "role", user: u })
                                }
                                title={
                                  u.role === "admin"
                                    ? t("admin.remove_admin")
                                    : t("admin.make_admin")
                                }
                              >
                                <Shield className="h-4 w-4" />
                              </Button>
                              <Button
                                variant={
                                  u.status === "ACTIVE"
                                    ? "destructive"
                                    : "outline"
                                }
                                size="icon-sm"
                                disabled={isSelf}
                                aria-label={
                                  u.status === "ACTIVE"
                                    ? `${t("admin.block")} ${u.username}`
                                    : `${t("admin.unblock")} ${u.username}`
                                }
                                onClick={() =>
                                  setPendingAction({ type: "status", user: u })
                                }
                                title={
                                  u.status === "ACTIVE"
                                    ? t("admin.block")
                                    : t("admin.unblock")
                                }
                              >
                                {u.status === "ACTIVE" ? (
                                  <UserX className="h-4 w-4" />
                                ) : (
                                  <UserCheck className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
