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
    apiKey?: string;
    model?: string;
    hasApiKey?: boolean;
  };
  googleId?: string | null;
  googleEmail?: string | null;
  hasPassword?: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  setToken: (token: string) => void;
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
      isAuthenticated: false,
      setAuth: (user, token) =>
        set({
          user,
          token,
          isAuthenticated: true,
        }),
      setToken: (token) =>
        set((state) => ({
          token,
          isAuthenticated: Boolean(token && state.user),
        })),
      updateAuth: (user) => set({ user }),
      logout: () => {
        const currentToken = get().token;
        const refreshToken = localStorage.getItem("refreshToken");

        // Clear local credentials immediately
        localStorage.removeItem("refreshToken");
        set({
          user: null,
          token: null,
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
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);
