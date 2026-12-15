import axios from "axios";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { API_URL } from "@/constants";

export interface User {
  _id: string;
  username: string;
  email: string;
  role: string;
  aiConfig?: {
    provider?: string;
    baseUrl?: string;
    apiKey?: string;
    model?: string;
    fastModel?: string;
    hasApiKey?: boolean;
  };
  googleId?: string | null;
  googleEmail?: string | null;
  hasPassword?: boolean;
}

const ACCESS_TOKEN_FALLBACK_MS = 7 * 24 * 60 * 60 * 1000;
const REFRESH_TOKEN_FALLBACK_MS = 30 * 24 * 60 * 60 * 1000;

const decodeTokenExpMs = (token?: string | null): number | null => {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
};

export interface AuthTokenMeta {
  refreshToken?: string | null;
  accessTokenExpiresAt?: number | null;
  refreshTokenExpiresAt?: number | null;
}

interface AuthState {
  user: User | null;
  token: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: number | null;
  refreshTokenExpiresAt: number | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string, meta?: AuthTokenMeta) => void;
  setToken: (token: string, meta?: AuthTokenMeta) => void;
  updateAuth: (user: User) => void;
  logout: () => void;
}

const sanitizeUserForStorage = (user: User | null): User | null => {
  if (!user) return null;
  if (!user.aiConfig) return user;

  const { apiKey, ...restAiConfig } = user.aiConfig;
  return {
    ...user,
    aiConfig: {
      ...restAiConfig,
      hasApiKey: Boolean(apiKey || restAiConfig.hasApiKey),
    },
  };
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      refreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      isAuthenticated: false,
      setAuth: (user, token, meta) => {
        const nextRefreshToken =
          meta?.refreshToken ??
          get().refreshToken ??
          localStorage.getItem("refreshToken");
        if (meta?.refreshToken) {
          localStorage.setItem("refreshToken", meta.refreshToken);
        }
        const now = Date.now();
        const accessTokenExpiresAt =
          meta?.accessTokenExpiresAt ??
          decodeTokenExpMs(token) ??
          now + ACCESS_TOKEN_FALLBACK_MS;
        const refreshTokenExpiresAt =
          meta?.refreshTokenExpiresAt ??
          (nextRefreshToken
            ? decodeTokenExpMs(nextRefreshToken) ??
              now + REFRESH_TOKEN_FALLBACK_MS
            : get().refreshTokenExpiresAt);

        set({
          user,
          token,
          refreshToken: nextRefreshToken,
          accessTokenExpiresAt,
          refreshTokenExpiresAt,
          isAuthenticated: true,
        });
      },
      setToken: (token, meta) => {
        const now = Date.now();
        set((state) => {
          const nextRefreshToken =
            meta?.refreshToken ?? state.refreshToken ?? null;
          if (meta?.refreshToken) {
            localStorage.setItem("refreshToken", meta.refreshToken);
          }
          return {
            token,
            refreshToken: nextRefreshToken,
            accessTokenExpiresAt:
              meta?.accessTokenExpiresAt ??
              decodeTokenExpMs(token) ??
              now + ACCESS_TOKEN_FALLBACK_MS,
            refreshTokenExpiresAt:
              meta?.refreshTokenExpiresAt ??
              (meta?.refreshToken
                ? decodeTokenExpMs(meta.refreshToken) ??
                  now + REFRESH_TOKEN_FALLBACK_MS
                : state.refreshTokenExpiresAt),
            isAuthenticated: Boolean(token && state.user),
          };
        });
      },
      updateAuth: (user) => set({ user }),
      logout: () => {
        const currentToken = get().token;
        const refreshToken =
          get().refreshToken || localStorage.getItem("refreshToken");

        // Clear local credentials immediately
        localStorage.removeItem("refreshToken");
        set({
          user: null,
          token: null,
          refreshToken: null,
          accessTokenExpiresAt: null,
          refreshTokenExpiresAt: null,
          isAuthenticated: false,
        });

        // Best-effort revoke refresh token on backend
        if (currentToken && refreshToken) {
          axios
            .post(
              `${API_URL}/auth/logout`,
              { refreshToken },
              {
                headers: { Authorization: `Bearer ${currentToken}` },
                timeout: 4000,
              },
            )
            .catch(() => {
              // Ignore network errors during logout cleanup
            });
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: sanitizeUserForStorage(state.user),
        token: state.token,
        refreshToken: state.refreshToken,
        accessTokenExpiresAt: state.accessTokenExpiresAt,
        refreshTokenExpiresAt: state.refreshTokenExpiresAt,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const storedRefresh =
          state.refreshToken || localStorage.getItem("refreshToken");
        if (storedRefresh && !localStorage.getItem("refreshToken")) {
          localStorage.setItem("refreshToken", storedRefresh);
        }
        if (
          state.isAuthenticated &&
          state.refreshTokenExpiresAt &&
          Date.now() >= state.refreshTokenExpiresAt
        ) {
          state.logout();
        }
      },
    },
  ),
);
