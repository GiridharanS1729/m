import axios from "axios";
import { clearStoredAuth, getStoredToken } from "../utils/authStorage";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://api.giridharans1729.workers.dev",
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || "";
    const isLoginRequest = requestUrl.includes("/api/auth/login");
    if (error.response?.status === 401 && !isLoginRequest) {
      clearStoredAuth();
      window.dispatchEvent(new CustomEvent("auth:unauthorized", {
        detail: { message: error.response?.data?.message || "Your session expired" },
      }));
      if (!["/", "/login"].includes(window.location.pathname)) {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);

export default api;
