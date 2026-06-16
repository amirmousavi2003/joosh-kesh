import { create } from "zustand";

let _id = 0;

export const useToastStore = create((set) => ({
  toasts: [],

  show(message, type = "info", duration = 4000) {
    const id = ++_id;
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, duration);
  },

  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));

// Imperative API — callable outside React components (stores, event handlers)
export const toast = {
  success: (msg, dur) => useToastStore.getState().show(msg, "success", dur),
  error:   (msg, dur) => useToastStore.getState().show(msg, "error",   dur),
  info:    (msg, dur) => useToastStore.getState().show(msg, "info",    dur),
  warning: (msg, dur) => useToastStore.getState().show(msg, "warning", dur),
};
