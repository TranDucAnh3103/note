import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, FileText } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/api/auth";
import toast from "react-hot-toast";
import { Button, Card, Input, Label } from "@/components/ui";
import { GoogleSignInButton, useGoogleSignIn } from "@/components/auth";

const RegisterPage = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState(1);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);
  const { isGoogleLoading, handleGoogleAccessToken } = useGoogleSignIn();
  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from
      ?.pathname || "/";

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendOtpRequest = async () => {
    const res: any = await authApi.sendOtp({ email: email.trim() });
    if (res?.success) {
      toast.success(res.message || "Mã OTP đã được gửi!");
      setCooldown(60);
      setStep(2);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim() || !password) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }

    try {
      setLoading(true);
      await sendOtpRequest();
    } catch (error: any) {
      toast.error(error?.message || "Không thể gửi OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) {
      toast.error("Vui lòng nhập mã OTP");
      return;
    }

    try {
      setLoading(true);
      const res: any = await authApi.register({
        username: username.trim(),
        email: email.trim(),
        password,
        otp: otp.trim(),
      });
      if (res?.success && res?.token && res?.user) {
        setAuth(res.user, res.token, {
          refreshToken: res.refreshToken,
          accessTokenExpiresAt: res.accessTokenExpiresAt,
          refreshTokenExpiresAt: res.refreshTokenExpiresAt,
        });
        toast.success("Đăng ký thành công!");
        navigate(redirectTo, { replace: true });
      }
    } catch (error: any) {
      toast.error(error?.message || "Đăng ký thất bại");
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
            Tạo tài khoản mới
          </p>
        </div>

        {step === 1 ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-username">Tên hiển thị</Label>
              <Input
                id="reg-username"
                name="username"
                type="text"
                autoComplete="name"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Tên của bạn (3–30 ký tự)"
                minLength={3}
                maxLength={30}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-email">Email</Label>
              <Input
                id="reg-email"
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
              <Label htmlFor="reg-password">Mật khẩu</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ít nhất 6 ký tự"
                  minLength={6}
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
              {loading ? "Đang xử lý..." : "Gửi mã OTP"}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-otp">Mã OTP</Label>
              <Input
                id="reg-otp"
                name="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Nhập mã 6 chữ số"
                maxLength={6}
                required
              />
              <p className="text-xs text-[var(--animal-text-muted)]">
                Mã OTP đã được gửi đến email{" "}
                <span className="font-bold">{email}</span>
              </p>
            </div>

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Đang xử lý..." : "Hoàn tất đăng ký"}
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                className="flex-1"
              >
                Quay lại
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={cooldown > 0 || loading}
                onClick={async () => {
                  try {
                    setLoading(true);
                    await sendOtpRequest();
                  } catch (error: any) {
                    toast.error(error?.message || "Không thể gửi lại OTP");
                  } finally {
                    setLoading(false);
                  }
                }}
                className="flex-1"
              >
                {cooldown > 0 ? `Gửi lại (${cooldown}s)` : "Gửi lại OTP"}
              </Button>
            </div>
          </form>
        )}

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
          label="Đăng ký nhanh với Google"
        />

        <div className="space-y-2 text-center text-sm text-[var(--animal-text-body)]">
          <div>
            Đã có tài khoản?{" "}
            <Link
              to="/login"
              state={location.state}
              className="font-bold text-[var(--animal-primary-active)] dark:text-[var(--animal-primary)] hover:underline"
            >
              Đăng nhập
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

export default RegisterPage;
