import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ProductShape, ProductFinish } from '@/types/product';
import { getProduct, getUnitPrice } from '@/lib/pricing';
import { safeStorage } from '@/lib/safeStorage';
import type { OrderItemType } from '@/types/order';

export interface CartItem {
  id: string;
  itemType?: OrderItemType;
  originalDesignId?: string;
  productId: string;
  productName: string;
  category: string;
  shape: ProductShape;
  size: string;
  finish: ProductFinish;
  quantity: number;
  pricePerUnit: number;
  designImageUrl: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) => set((state) => ({ items: [...state.items, item] })),
      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),
      updateQuantity: (id, quantity) =>
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id !== id) return item;
            const qty = Math.max(1, quantity);
            if (item.itemType === 'original_brand') {
              return { ...item, quantity: qty };
            }
            const product = getProduct(item.productId);
            const pricePerUnit = product ? getUnitPrice(product, qty) : item.pricePerUnit;
            return { ...item, quantity: qty, pricePerUnit };
          }),
        })),
      clearCart: () => set({ items: [] }),
      getSubtotal: () =>
        get().items.reduce((total, item) => total + item.pricePerUnit * item.quantity, 0),
      getItemCount: () => get().items.reduce((n, item) => n + item.quantity, 0),
    }),
    {
      name: 'paper-and-peach-cart',
      storage: createJSONStorage(() => safeStorage),
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
    }
  )
);
