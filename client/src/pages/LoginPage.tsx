import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, FileText } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/api/auth";
import toast from "react-hot-toast";
import { Button, Card, Input, Label } from "@/components/ui";
import { GoogleSignInButton, useGoogleSignIn } from "@/components/auth";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const { isGoogleLoading, handleGoogleAccessToken } = useGoogleSignIn();
  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname || "/";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Vui lòng nhập đầy đủ email và mật khẩu");
      return;
    }

    try {
      setLoading(true);
      const res: any = await authApi.login({ email: email.trim(), password });
      if (res?.success && res?.token && res?.user) {
        setAuth(res.user, res.token, {
          refreshToken: res.refreshToken,
          accessTokenExpiresAt: res.accessTokenExpiresAt,
          refreshTokenExpiresAt: res.refreshTokenExpiresAt,
        });
        toast.success("Đăng nhập thành công!");
        navigate(redirectTo, { replace: true });
      } else {
        toast.error("Đăng nhập thất bại");
      }
    } catch (error: any) {
      toast.error(error?.message || "Tài khoản hoặc mật khẩu không đúng");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6 rounded-[24px]">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-[18px] bg-[var(--animal-primary)] flex items-center justify-center shadow-[0_4px_0_0_var(--animal-shadow-btn)]">
            <FileText className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--animal-text)]">
            MemoStack
          </h1>
          <p className="text-sm text-[var(--animal-text-muted)]">
            Đăng nhập để tiếp tục quản lý ghi chú của bạn
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="login-password">Mật khẩu</Label>
            <div className="relative">
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="pr-11"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Đang xử lý..." : "Đăng nhập"}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-[var(--animal-border-subtle)]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase font-bold">
            <span className="bg-card px-3 text-[var(--animal-text-muted)]">
              Hoặc
            </span>
          </div>
        </div>

        <GoogleSignInButton
          onAccessToken={handleGoogleAccessToken}
          isLoading={isGoogleLoading}
          disabled={loading}
          className="w-full"
          label="Đăng nhập với Google"
        />

        <div className="space-y-2 text-center text-sm text-[var(--animal-text-body)]">
          <div>
            Chưa có tài khoản?{" "}
            <Link
              to="/register"
              state={location.state}
              className="font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] hover:underline"
            >
              Đăng ký ngay
            </Link>
          </div>
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--animal-text-muted)] hover:text-[var(--animal-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về trang chủ
            </Link>
          </div>
        </div>
      </Card>
    </main>
  );
};

export default LoginPage;
