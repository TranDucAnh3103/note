import axios, {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { API_URL } from "@/constants";
import { useAuthStore } from "@/store/authStore";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 12000,
});

const PUBLIC_AUTH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/send-otp",
  "/auth/google",
  "/auth/refresh-token",
  "/public/",
];

type RefreshResult =
  | { status: "ok"; token: string }
  | { status: "invalid"; token: null }
  | { status: "transient"; token: null };

let refreshPromise: Promise<RefreshResult> | null = null;

const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;

export const refreshAccessToken = async (): Promise<RefreshResult> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async (): Promise<RefreshResult> => {
    const state = useAuthStore.getState();
    const refreshToken =
      state.refreshToken || localStorage.getItem("refreshToken");
    if (!refreshToken) {
      return { status: "invalid", token: null };
    }

    if (
      state.refreshTokenExpiresAt &&
      Date.now() >= state.refreshTokenExpiresAt
    ) {
      return { status: "invalid", token: null };
    }

    try {
      const res = await axios.post<{
        success?: boolean;
        token?: string;
        refreshToken?: string;
        accessTokenExpiresAt?: number;
        refreshTokenExpiresAt?: number;
      }>(`${API_URL}/auth/refresh-token`, { refreshToken }, { timeout: 10000 });

      if (res.data?.success && res.data?.token) {
        useAuthStore.getState().setToken(res.data.token, {
          refreshToken: res.data.refreshToken,
          accessTokenExpiresAt: res.data.accessTokenExpiresAt,
          refreshTokenExpiresAt: res.data.refreshTokenExpiresAt,
        });
        return { status: "ok", token: res.data.token };
      }
      return { status: "invalid", token: null };
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 400 || status === 401 || status === 403) {
        return { status: "invalid", token: null };
      }
      // Network/offline/5xx errors must not drop the 30-day session
      return { status: "transient", token: null };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

// Request interceptor
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const requestUrl = config.url || "";
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) =>
      requestUrl.includes(path),
    );
    const state = useAuthStore.getState();
    let token = state.token;

    if (!isPublicAuthRequest && state.isAuthenticated) {
      if (
        state.refreshTokenExpiresAt &&
        Date.now() >= state.refreshTokenExpiresAt
      ) {
        state.logout();
        token = null;
      } else if (
        token &&
        state.accessTokenExpiresAt &&
        Date.now() >= state.accessTokenExpiresAt - TOKEN_REFRESH_SKEW_MS
      ) {
        const refreshed = await refreshAccessToken();
        if (refreshed.status === "ok" && refreshed.token) {
          token = refreshed.token;
        } else if (refreshed.status === "invalid") {
          state.logout();
          token = null;
        }
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

// Response interceptor
api.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  async (error: AxiosError<{ error?: string; errors?: Array<{ message?: string }> }>) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    const requestUrl = originalRequest?.url || "";
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) =>
      requestUrl.includes(path),
    );

    // Handle 401 Unauthorized on protected endpoints with concurrency lock
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isPublicAuthRequest
    ) {
      originalRequest._retry = true;

      const refreshResult = await refreshAccessToken();
      if (refreshResult.status === "ok" && refreshResult.token) {
        originalRequest.headers.Authorization = `Bearer ${refreshResult.token}`;
        return api(originalRequest);
      }

      if (refreshResult.status === "invalid") {
        const wasAuthenticated = useAuthStore.getState().isAuthenticated;
        useAuthStore.getState().logout();
        const path = window.location.pathname;
        if (
          wasAuthenticated &&
          path !== "/" &&
          path !== "/login" &&
          path !== "/register"
        ) {
          window.location.replace("/login");
        }
      }
    }

    const details = error.response?.status === 422 && Array.isArray(error.response.data?.errors)
      ? error.response.data.errors.map((entry) => entry?.message).filter(Boolean).join(" · ")
      : "";
    const message =
      details ||
      (error.code === "ECONNABORTED" ? "Yêu cầu phản hồi quá chậm. Hãy thử lại." : "") ||
      error.response?.data?.error ||
      error.message ||
      "Đã xảy ra lỗi kết nối";
    return Promise.reject(new Error(message));
  },
);

export default api;
