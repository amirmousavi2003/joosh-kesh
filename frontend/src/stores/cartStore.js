import { create } from "zustand";
import { cartApi } from "../api/client";
import { toast } from "./toastStore";

export const useCartStore = create((set, get) => ({
  cart:          null,
  isLoading:     false,
  isDrawerOpen:  false,

  openDrawer:  () => set({ isDrawerOpen: true  }),
  closeDrawer: () => set({ isDrawerOpen: false }),

  async fetchCart() {
    set({ isLoading: true });
    try {
      const cart = await cartApi.get();
      set({ cart, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  async addItem(menuItemSlug, sizeId = null, quantity = 1, note = "") {
    // Optimistic update: bump item_count immediately so badge feels instant
    set((s) => ({
      cart: s.cart
        ? { ...s.cart, item_count: (s.cart.item_count || 0) + quantity }
        : s.cart,
    }));
    try {
      const cart = await cartApi.addItem({
        menu_item_slug: menuItemSlug,
        quantity,
        note,
        ...(sizeId && { size_id: sizeId }),
      });
      set({ cart }); // replace with server truth
    } catch (err) {
      // Revert optimistic update on failure
      set((s) => ({
        cart: s.cart
          ? { ...s.cart, item_count: Math.max(0, (s.cart.item_count || 0) - quantity) }
          : s.cart,
      }));
      throw err;
    }
  },

  async updateItem(itemId, quantity) {
    const cart = await cartApi.updateItem(itemId, { quantity });
    set({ cart });
  },

  async removeItem(itemId) {
    const cart = await cartApi.removeItem(itemId);
    set({ cart });
  },

  async clearCart() {
    await cartApi.clear();
    set((s) => ({
      cart: s.cart ? { ...s.cart, items: [], total_amount: 0, item_count: 0 } : null,
    }));
  },

  get itemCount() {
    return get().cart?.item_count ?? 0;
  },
}));
