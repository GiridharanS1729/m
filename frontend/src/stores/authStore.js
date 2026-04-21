import { create } from "zustand";
import api from "../api/client";
import { clearStoredAuth, getStoredToken, getStoredUser, setStoredAuth } from "../utils/authStorage";

const initialToken = getStoredToken();

export const useAuthStore = create((set, get) => ({
  token: initialToken,
  user: getStoredUser(),
  isAuthenticated: Boolean(initialToken),
  loading: false,
  validating: Boolean(initialToken),
  initialized: !initialToken,
  error: "",

  login: async (username, password) => {
    set({ loading: true, error: "" });
    try {
      const { data } = await api.post("/api/auth/login", { username, password });
      const user = data.user || { username };
      setStoredAuth(data.token, user);
      set({
        token: data.token,
        user,
        isAuthenticated: true,
        loading: false,
        validating: false,
        initialized: true,
      });
      return true;
    } catch (error) {
      const message = error.response?.data?.message || "Unable to sign in";
      set({ error: message, loading: false, validating: false, initialized: true });
      return false;
    }
  },

  validateSession: async () => {
    const token = getStoredToken();
    if (!token) {
      clearStoredAuth();
      set({ token: null, user: null, isAuthenticated: false, validating: false, initialized: true });
      return false;
    }

    set({ token, validating: true });
    try {
      const { data } = await api.get("/api/auth/me");
      const user = data.user;
      setStoredAuth(token, user);
      set({ token, user, isAuthenticated: true, validating: false, initialized: true });
      return true;
    } catch {
      get().logout();
      set({ validating: false, initialized: true });
      return false;
    }
  },

  logout: () => {
    clearStoredAuth();
    set({
      token: null,
      user: null,
      isAuthenticated: false,
      loading: false,
      validating: false,
      initialized: true,
      error: "",
    });
  },
}));
