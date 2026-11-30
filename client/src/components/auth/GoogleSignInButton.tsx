import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useGoogleLogin } from "@react-oauth/google";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button, type ButtonProps } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { authApi } from "@/api/auth";
import { useAuthStore } from "@/store/authStore";

export function useGoogleSignIn(defaultRedirect = "/") {
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);

  const handleGoogleAccessToken = async (accessToken: string) => {
    try {
      setIsGoogleLoading(true);
      const res: any = await authApi.googleLogin({ accessToken });
      if (res?.success && res?.token && res?.user) {
        setAuth(res.user, res.token, {
          refreshToken: res.refreshToken,
          accessTokenExpiresAt: res.accessTokenExpiresAt,
          refreshTokenExpiresAt: res.refreshTokenExpiresAt,
        });
        toast.success("Đăng nhập Google thành công!");
        const fromState = (location.state as { from?: { pathname?: string } } | null)
          ?.from?.pathname;
        navigate(fromState || defaultRedirect, { replace: true });
      }
    } catch (error: any) {
      toast.error(error?.message || "Lỗi đăng nhập Google");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return { isGoogleLoading, handleGoogleAccessToken };
}

interface GoogleSignInButtonProps {
  onAccessToken: (accessToken: string) => Promise<void> | void;
  label?: string;
  disabled?: boolean;
  isLoading?: boolean;
  className?: string;
  size?: ButtonProps["size"];
  errorMessage?: string;
}

export function GoogleSignInButton({
  onAccessToken,
  label = "Tiếp tục với Google",
  disabled = false,
  isLoading = false,
  className,
  size = "default",
  errorMessage = "Đăng nhập Google thất bại",
}: GoogleSignInButtonProps) {
  const [isAuthorizing, setIsAuthorizing] = useState(false);

  const login = useGoogleLogin({
    scope: "openid email profile",
    onSuccess: async (tokenResponse) => {
      if (!tokenResponse?.access_token) {
        setIsAuthorizing(false);
        toast.error(errorMessage);
        return;
      }
      try {
        await onAccessToken(tokenResponse.access_token);
      } finally {
        setIsAuthorizing(false);
      }
    },
    onError: () => {
      setIsAuthorizing(false);
      toast.error(errorMessage);
    },
    onNonOAuthError: (nonOAuthError) => {
      setIsAuthorizing(false);
      if (nonOAuthError?.type === "popup_failed_to_open") {
        toast.error(
          "Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup để tiếp tục với Google.",
        );
      }
    },
  });

  const busy = isLoading || isAuthorizing;

  const handleClick = () => {
    if (disabled || busy) return;
    setIsAuthorizing(true);
    login();
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      onClick={handleClick}
      disabled={disabled || busy}
      className={cn(
        "gap-2.5 bg-[var(--animal-bg-content)] hover:bg-[var(--animal-bg-secondary)] border-[var(--animal-border)] text-[var(--animal-text)] font-semibold",
        className,
      )}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin text-[var(--animal-primary)]" />
      ) : (
        <svg
          className="h-4 w-4 shrink-0"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
      )}
      <span>{label}</span>
    </Button>
  );
}
