import api from "./client";

export const authApi = {
  sendOtp: (data: { email: string }) => api.post("/auth/send-otp", data),
  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data),
  register: (data: {
    username: string;
    email: string;
    password: string;
    otp: string;
  }) => api.post("/auth/register", data),
  googleLogin: (
    payload: { credential?: string; accessToken?: string } | string,
  ) =>
    api.post(
      "/auth/google",
      typeof payload === "string" ? { credential: payload } : payload,
    ),
  linkGoogle: (
    payload: { credential?: string; accessToken?: string } | string,
  ) =>
    api.post(
      "/auth/google/link",
      typeof payload === "string" ? { credential: payload } : payload,
    ),
  unlinkGoogle: () => api.delete("/auth/google/link"),
  logout: (refreshToken?: string | null) =>
    api.post("/auth/logout", { refreshToken }),
  getMe: () => api.get("/auth/me"),
  updateMe: (data: {
    aiConfig?: {
      provider?: string;
      baseUrl?: string;
      apiKey?: string;
      clearApiKey?: boolean;
      model?: string;
      fastModel?: string;
    };
  }) => api.put("/auth/me", data),
  getUsers: () => api.get("/auth/users"),
  updateUser: (
    id: string,
    data: { role?: string; status?: string },
  ) => api.put(`/auth/users/${id}`, data),
};
