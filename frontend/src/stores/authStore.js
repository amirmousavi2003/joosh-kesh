import { create } from "zustand";
import { authApi, ApiError } from "../api/client";
import { toast } from "./toastStore";

export const useAuthStore = create((set, get) => ({
  user:          null,
  isLoading:     false,
  isInitialised: false, // true once fetchMe() resolves — gates the whole app

  // Called once on App mount. Even a 401 is "resolved" (user is just a guest).
  async fetchMe() {
    try {
      const user = await authApi.me();
      set({ user, isInitialised: true });
    } catch {
      set({ user: null, isInitialised: true });
    }
  },

  async login(phone_number, password) {
    set({ isLoading: true });
    try {
      const user = await authApi.login({ phone_number, password });
      set({ user, isLoading: false });
      return user;
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  async register(data) {
    set({ isLoading: true });
    try {
      await authApi.register(data);
      set({ isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  async logout() {
    try {
      await authApi.logout();
    } finally {
      set({ user: null });
      toast.info("از حساب کاربری خارج شدید");
    }
  },

  get isCustomer() { return get().user?.role === "customer"; },
  get isStaff()    { return get().user?.role === "staff";    },
  get isAdmin()    { return get().user?.role === "admin";    },
  get isStaffOrAdmin() {
    const r = get().user?.role;
    return r === "staff" || r === "admin";
  },
}));
