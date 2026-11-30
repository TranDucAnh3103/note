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
  googleLogin: (credential: string) =>
    api.post("/auth/google", { credential }),
  linkGoogle: (credential: string) =>
    api.post("/auth/google/link", { credential }),
  logout: (refreshToken?: string | null) =>
    api.post("/auth/logout", { refreshToken }),
  getMe: () => api.get("/auth/me"),
  updateMe: (data: {
    aiConfig?: { provider?: string; apiKey?: string; model?: string };
  }) => api.put("/auth/me", data),
  getUsers: () => api.get("/auth/users"),
  updateUser: (
    id: string,
    data: { role?: string; status?: string },
  ) => api.put(`/auth/users/${id}`, data),
};
