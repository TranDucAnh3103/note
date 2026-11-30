import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Settings,
  Keyboard,
  Info,
  RotateCcw,
  Eye,
  EyeOff,
  Save,
  Sparkles,
  Trash2,
  CheckCircle2,
  Unlink,
  UserCheck,
} from "lucide-react";
import {
  useSettingsStore,
  useI18n,
  NOTES_QUERY_KEY,
  FOLDERS_QUERY_KEY,
} from "../hooks";
import {
  Input,
  Textarea,
  Select,
  Button,
  Badge,
  Switch,
  Label,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui";
import { GoogleSignInButton } from "../components/auth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/AlertDialog";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/authStore";
import { authApi } from "../api/auth";
import { cn } from "@/lib/utils";

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const { settings, updateSettings, resetSettings } = useSettingsStore();
  const { user, updateAuth } = useAuthStore();
  const { t } = useI18n();

  const [editingShortcut, setEditingShortcut] = useState<string | null>(null);
  const [tempLanguage, setTempLanguage] = useState<"vi" | "en">(
    settings.language,
  );
  const [autoSaveInput, setAutoSaveInput] = useState<string>(
    String(Math.max(30, Math.round((settings.autoSaveDelay || 30000) / 1000))),
  );

  // Local AI config state (avoids firing API request on every keystroke)
  const [aiProvider, setAiProvider] = useState<string>(
    user?.aiConfig?.provider || "default",
  );
  const [aiApiKey, setAiApiKey] = useState<string>(
    user?.aiConfig?.apiKey || "",
  );
  const [aiModel, setAiModel] = useState<string>(user?.aiConfig?.model || "");
  const [showApiKey, setShowApiKey] = useState(false);
  const [isSavingAi, setIsSavingAi] = useState(false);

  const [showEmptyTrashDialog, setShowEmptyTrashDialog] = useState(false);
  const [isEmptyingTrash, setIsEmptyingTrash] = useState(false);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);
  const [showUnlinkGoogleDialog, setShowUnlinkGoogleDialog] = useState(false);
  const [isUnlinkingGoogle, setIsUnlinkingGoogle] = useState(false);

  const handleLinkGoogle = async (accessToken: string) => {
    if (isLinkingGoogle) return;
    try {
      setIsLinkingGoogle(true);
      const res: any = await authApi.linkGoogle({ accessToken });
      if (res?.success && res?.data) {
        updateAuth(res.data);
        toast.success(t("settings.link_google_success"));
      }
    } catch (error: any) {
      toast.error(error?.message || t("settings.link_google_error"));
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (isUnlinkingGoogle) return;
    try {
      setIsUnlinkingGoogle(true);
      const res: any = await authApi.unlinkGoogle();
      if (res?.success && res?.data) {
        updateAuth(res.data);
        toast.success(t("settings.unlink_google_success"));
        setShowUnlinkGoogleDialog(false);
      }
    } catch (error: any) {
      toast.error(error?.message || t("settings.unlink_google_error"));
    } finally {
      setIsUnlinkingGoogle(false);
    }
  };

  useEffect(() => {
    setTempLanguage(settings.language);
  }, [settings.language]);

  useEffect(() => {
    setAutoSaveInput(
      String(
        Math.max(30, Math.round((settings.autoSaveDelay || 30000) / 1000)),
      ),
    );
  }, [settings.autoSaveDelay]);

  useEffect(() => {
    if (user?.aiConfig) {
      setAiProvider(user.aiConfig.provider || "default");
      setAiApiKey(user.aiConfig.apiKey || "");
      setAiModel(user.aiConfig.model || "");
    }
  }, [user?.aiConfig]);

  const handleSaveAiConfig = async () => {
    if (!user || isSavingAi) return;
    setIsSavingAi(true);
    try {
      const payload: { provider?: string; apiKey?: string; model?: string } =
        {
          provider: aiProvider,
          model: aiModel.trim(),
        };
      if (aiProvider !== "default" && aiApiKey.trim()) {
        payload.apiKey = aiApiKey.trim();
      }
      await authApi.updateMe({ aiConfig: payload });
      updateAuth({
        ...user,
        aiConfig: {
          ...user.aiConfig,
          provider: aiProvider,
          model: aiModel.trim(),
          apiKey: payload.apiKey,
          hasApiKey: Boolean(
            payload.apiKey || user.aiConfig?.hasApiKey,
          ),
        },
      });
      toast.success("Đã lưu cấu hình AI");
    } catch {
      toast.error("Lỗi khi lưu cấu hình AI");
    } finally {
      setIsSavingAi(false);
    }
  };

  const handleReset = () => {
    resetSettings();
    toast.success("Đã khôi phục cài đặt mặc định");
  };

  const commitAutoSaveDelay = (rawValue: string) => {
    const parsed = Number(rawValue);
    const clampedSeconds = Number.isFinite(parsed)
      ? Math.min(3600, Math.max(30, Math.round(parsed)))
      : 30;
    setAutoSaveInput(String(clampedSeconds));
    updateSettings({ autoSaveDelay: clampedSeconds * 1000 });
  };

  const handleEmptyTrash = async () => {
    if (isEmptyingTrash) return;
    setIsEmptyingTrash(true);
    try {
      const { noteApi } = await import("@/api");
      await noteApi.emptyTrash();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NOTES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: FOLDERS_QUERY_KEY }),
      ]);
      toast.success(t("settings.trash_empty"));
      setShowEmptyTrashDialog(false);
    } catch {
      toast.error(t("settings.trash_error"));
    } finally {
      setIsEmptyingTrash(false);
    }
  };

  const keyboardShortcuts = [
    {
      id: "CREATE_NOTE",
      key: settings.shortcuts?.CREATE_NOTE || "Alt+N",
      description: "Tạo ghi chú mới",
      category: "Ghi chú",
    },
    {
      id: "SEARCH",
      key: settings.shortcuts?.SEARCH || "Alt+F",
      description: "Mở tìm kiếm",
      category: "Tìm kiếm",
    },
    {
      id: "TOGGLE_SIDEBAR",
      key: settings.shortcuts?.TOGGLE_SIDEBAR || "Alt+B",
      description: "Mở/đóng sidebar",
      category: "Giao diện",
    },
    {
      id: "TOGGLE_THEME",
      key: settings.shortcuts?.TOGGLE_THEME || "Alt+D",
      description: "Chuyển đổi chế độ sáng/tối",
      category: "Giao diện",
    },
    {
      id: "IMPORT",
      key: settings.shortcuts?.IMPORT || "Alt+I",
      description: "Nhập file",
      category: "Ghi chú",
    },
    {
      id: "GO_HOME",
      key: settings.shortcuts?.GO_HOME || "Alt+H",
      description: "Về trang chủ",
      category: "Điều hướng",
    },
    {
      id: "ESCAPE",
      key: "Escape",
      description: "Đóng modal/hộp thoại",
      category: "Điều hướng",
    },
    {
      id: "ENTER",
      key: "Enter",
      description: "Thêm tag (trong ô nhập tag)",
      category: "Ghi chú",
    },
  ];

  const groupedShortcuts = keyboardShortcuts.reduce(
    (acc, shortcut) => {
      if (!acc[shortcut.category]) {
        acc[shortcut.category] = [];
      }
      acc[shortcut.category].push(shortcut);
      return acc;
    },
    {} as Record<string, typeof keyboardShortcuts>,
  );

  const handleShortcutKeyDown = (id: string, e: React.KeyboardEvent) => {
    if (id === "ESCAPE" || id === "ENTER") return;
    e.preventDefault();
    e.stopPropagation();

    if (e.key === "Escape") {
      setEditingShortcut(null);
      return;
    }

    const modifiers = [];
    if (e.ctrlKey) modifiers.push("Ctrl");
    if (e.altKey) modifiers.push("Alt");
    if (e.shiftKey) modifiers.push("Shift");

    const key = e.key.toUpperCase();
    if (["CONTROL", "ALT", "SHIFT", "META"].includes(key)) return;

    if (modifiers.length > 0) {
      const newShortcut = [...modifiers, key].join("+");
      updateSettings({
        shortcuts: {
          ...settings.shortcuts,
          [id]: newShortcut,
        },
      });
      setEditingShortcut(null);
      toast.success("Đã cập nhật phím tắt");
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-animal-fade-in">
      <AlertDialog
        open={showEmptyTrashDialog}
        onOpenChange={setShowEmptyTrashDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dọn sạch thùng rác?</AlertDialogTitle>
            <AlertDialogDescription>
              Tất cả ghi chú trong thùng rác sẽ bị xóa vĩnh viễn và không thể
              khôi phục.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEmptyingTrash}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleEmptyTrash}
              disabled={isEmptyingTrash}
              className="bg-[var(--animal-error)] hover:bg-[#eb6d6d] shadow-[0_4px_0_0_var(--animal-shadow-btn-danger)]"
            >
              {isEmptyingTrash ? "Đang dọn..." : t("settings.empty_trash")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-[16px] bg-[var(--animal-primary-bg)]">
          <Settings className="h-6 w-6 text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)]" />
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--animal-text)]">
          {t("app.settings")}
        </h1>
      </div>

      {/* Account Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.account")}
          </CardTitle>
          <CardDescription>{t("settings.account_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {user && (
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-secondary)]/60 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--animal-primary-bg)] text-[var(--animal-primary-active)]">
                <UserCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-[var(--animal-text)]">
                  {user.username}
                </p>
                <p className="truncate text-sm text-[var(--animal-text-body)]">
                  {user.email}
                </p>
              </div>
            </div>
          )}

          {/* Google Account Linking */}
          <div className="rounded-2xl border border-[var(--animal-border-subtle)] bg-[var(--animal-bg-content)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--animal-text)]">
                  Google
                </span>
                {user?.googleId ? (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("settings.google_linked")}
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    {t("settings.google_unlinked")}
                  </Badge>
                )}
              </div>
            </div>

            {user?.googleId ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--animal-text)] truncate">
                    {user.googleEmail || user.email}
                  </p>
                  {!user.hasPassword && (
                    <p className="text-xs text-[var(--animal-text-muted)]">
                      {t("settings.unlink_google_no_password")}
                    </p>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!user.hasPassword || isUnlinkingGoogle}
                  onClick={() => setShowUnlinkGoogleDialog(true)}
                  className="gap-2 shrink-0"
                >
                  <Unlink className="h-4 w-4" />
                  {t("settings.unlink_google")}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-[var(--animal-text-body)]">
                  {t("settings.link_google_desc")}
                </p>
                <GoogleSignInButton
                  onAccessToken={handleLinkGoogle}
                  isLoading={isLinkingGoogle}
                  label={t("settings.link_google")}
                  errorMessage={t("settings.link_google_error")}
                  size="sm"
                  className="shrink-0"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end pt-1">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => toast(t("settings.delete_account_dev"))}
            >
              {t("settings.delete_account")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* App Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.app")}
          </CardTitle>
          <CardDescription>{t("settings.app_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="appName">{t("settings.app_name")}</Label>
            <Input
              id="appName"
              value={settings.appName}
              onChange={(e) => updateSettings({ appName: e.target.value })}
              placeholder="MemoStack"
              className="max-w-md"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="welcomeMessage">{t("settings.welcome")}</Label>
            <Textarea
              id="welcomeMessage"
              value={settings.welcomeMessage}
              onChange={(e) =>
                updateSettings({ welcomeMessage: e.target.value })
              }
              placeholder="Chào mừng bạn đến với ứng dụng ghi chú!"
              className="max-w-md resize-none"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-3">
            <Switch
              id="showWelcome"
              checked={settings.showWelcome}
              onCheckedChange={(checked) =>
                updateSettings({ showWelcome: checked })
              }
            />
            <Label htmlFor="showWelcome">{t("settings.show_welcome")}</Label>
          </div>

          <div className="space-y-2 pt-1 max-w-md">
            <Label htmlFor="language">{t("settings.language")}</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Select
                id="language"
                wrapperClassName="flex-1"
                value={tempLanguage}
                onChange={(e) =>
                  setTempLanguage(e.target.value as "vi" | "en")
                }
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </Select>
              <Button
                onClick={() => {
                  updateSettings({ language: tempLanguage });
                  toast.success(t("settings.language_update"));
                }}
              >
                {t("settings.save")}
              </Button>
            </div>
          </div>

          <Button
            variant="outline"
            onClick={handleReset}
            className="gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            {t("settings.reset")}
          </Button>
        </CardContent>
      </Card>

      {/* AI Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.ai")}
          </CardTitle>
          <CardDescription>{t("settings.ai_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Switch
              id="aiEnabled"
              checked={settings.aiEnabled}
              onCheckedChange={(checked) =>
                updateSettings({ aiEnabled: checked })
              }
            />
            <Label htmlFor="aiEnabled">{t("settings.enable_ai")}</Label>
          </div>

          {settings.aiEnabled && (
            <div className="space-y-4 border-t border-[var(--animal-border-subtle)] pt-4 max-w-md">
              <div className="space-y-2">
                <Label htmlFor="aiProvider">Nhà cung cấp</Label>
                <Select
                  id="aiProvider"
                  value={aiProvider}
                  onChange={(e) => setAiProvider(e.target.value)}
                >
                  <option value="default">Mặc định hệ thống</option>
                  <option value="xkiro">Xkiro</option>
                  <option value="9router">9Router</option>
                  <option value="openrouter">OpenRouter</option>
                </Select>
              </div>

              {aiProvider !== "default" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="aiApiKey">API Key</Label>
                    <div className="relative">
                      <Input
                        id="aiApiKey"
                        type={showApiKey ? "text" : "password"}
                        value={aiApiKey}
                        onChange={(e) => setAiApiKey(e.target.value)}
                        placeholder={
                          user?.aiConfig?.hasApiKey
                            ? "Đã lưu API Key (nhập mới để thay đổi)"
                            : "Nhập API Key của bạn..."
                        }
                        className="pr-11"
                      />
                      <button
                        type="button"
                        aria-label={showApiKey ? "Ẩn API Key" : "Hiện API Key"}
                        aria-pressed={showApiKey}
                        onClick={() => setShowApiKey((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
                      >
                        {showApiKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="aiModel">
                      Tên Model (vd: gpt-4o, claude-3...)
                    </Label>
                    <Input
                      id="aiModel"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      placeholder="Nhập tên Model..."
                    />
                  </div>
                </>
              )}

              <Button onClick={handleSaveAiConfig} disabled={isSavingAi}>
                {isSavingAi ? "Đang lưu..." : "Lưu cấu hình AI"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Display Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.display")}
          </CardTitle>
          <CardDescription>{t("settings.display_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>{t("settings.highlight")}</Label>
            <div className="flex flex-wrap gap-2.5">
              {[
                "#fef08a",
                "#bbf7d0",
                "#bfdbfe",
                "#ddd6fe",
                "#fbcfe8",
                "#fed7aa",
              ].map((color) => {
                const selected = settings.highlightColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Chọn màu đánh dấu ${color}`}
                    aria-pressed={selected}
                    onClick={() => updateSettings({ highlightColor: color })}
                    className={cn(
                      "w-9 h-9 rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--animal-focus-yellow)]",
                      selected
                        ? "border-[var(--animal-primary)] ring-2 ring-[var(--animal-primary)]/30 scale-110"
                        : "border-[var(--animal-border)] hover:scale-105",
                    )}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Auto-save Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Save className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.autosave")}
          </CardTitle>
          <CardDescription>{t("settings.autosave_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Switch
              id="autoSave"
              checked={settings.autoSave}
              onCheckedChange={(checked) =>
                updateSettings({ autoSave: checked })
              }
            />
            <Label htmlFor="autoSave">{t("settings.enable_autosave")}</Label>
          </div>

          {settings.autoSave && (
            <div className="space-y-2">
              <Label htmlFor="autoSaveDelay">
                {t("settings.autosave_delay")}
              </Label>
              <Input
                id="autoSaveDelay"
                type="number"
                inputMode="numeric"
                min={30}
                max={3600}
                value={autoSaveInput}
                onChange={(e) => setAutoSaveInput(e.target.value)}
                onBlur={(e) => commitAutoSaveDelay(e.target.value)}
                className="max-w-[120px]"
              />
              <p className="text-xs text-[var(--animal-text-muted)]">
                Ghi chú sẽ tự động lưu sau{" "}
                {Math.max(30, Math.round(settings.autoSaveDelay / 1000))} giây
                khi có thay đổi (tối thiểu 30 giây).
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trash Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-[var(--animal-error)]" />
            {t("app.trash")}
          </CardTitle>
          <CardDescription>{t("settings.trash_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            className="gap-2"
            onClick={() => setShowEmptyTrashDialog(true)}
          >
            <Trash2 className="h-4 w-4" />
            {t("settings.empty_trash")}
          </Button>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts - Desktop */}
      <Card className="hidden md:block">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-[var(--animal-primary)]" />
            {t("settings.shortcuts")}
          </CardTitle>
          <CardDescription>{t("settings.shortcuts_desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            {Object.entries(groupedShortcuts).map(([category, shortcuts]) => (
              <div key={category} className="space-y-3">
                <h3 className="font-bold text-xs text-[var(--animal-text-muted)] uppercase tracking-wider">
                  {category}
                </h3>
                <div className="space-y-2">
                  {shortcuts.map((shortcut) => (
                    <div
                      key={shortcut.id}
                      className="flex items-center justify-between px-3 py-2 rounded-[14px] bg-[var(--animal-bg-secondary)]/70 cursor-pointer hover:bg-[var(--animal-bg-secondary)] transition-colors"
                      onClick={() => {
                        if (
                          shortcut.id !== "ESCAPE" &&
                          shortcut.id !== "ENTER"
                        ) {
                          setEditingShortcut(shortcut.id);
                        }
                      }}
                    >
                      <span className="text-sm font-medium">
                        {shortcut.description}
                      </span>
                      {editingShortcut === shortcut.id ? (
                        <input
                          autoFocus
                          onBlur={() => setEditingShortcut(null)}
                          onKeyDown={(e) =>
                            handleShortcutKeyDown(shortcut.id, e)
                          }
                          className="px-2.5 py-1 text-xs font-bold border-2 border-[var(--animal-focus-yellow)] rounded-full outline-none text-center bg-[var(--animal-bg-input)] w-28"
                          placeholder="Nhấn phím..."
                          readOnly
                        />
                      ) : (
                        <kbd
                          className="px-2.5 py-1 text-xs font-bold bg-card border border-[var(--animal-border)] rounded-full"
                          title={
                            shortcut.id !== "ESCAPE" && shortcut.id !== "ENTER"
                              ? "Bấm vào để đổi"
                              : ""
                          }
                        >
                          {shortcut.key}
                        </kbd>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Mobile notice for keyboard shortcuts */}
      <Card className="md:hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-[var(--animal-primary)]" />
            Phím tắt
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-[var(--animal-text-body)]">
            Phím tắt chỉ hoạt động trên máy tính. Vui lòng sử dụng thanh điều
            hướng cảm ứng phía dưới trên thiết bị di động.
          </p>
        </CardContent>
      </Card>

      <AlertDialog
        open={showUnlinkGoogleDialog}
        onOpenChange={setShowUnlinkGoogleDialog}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("settings.unlink_google_title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.unlink_google_confirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUnlinkingGoogle}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleUnlinkGoogle();
              }}
              disabled={isUnlinkingGoogle}
            >
              {t("settings.unlink_google")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SettingsPage;
