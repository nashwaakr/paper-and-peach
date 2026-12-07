import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { safeStorage } from '@/lib/safeStorage';
import {
  ORDER_STATUS_LABEL,
  normalizeOrderStatus,
  type Order,
  type OrderCustomer,
  type OrderItem,
  type OrderStatus,
} from '@/types/order';

export { ORDER_STATUS_LABEL, normalizeOrderStatus };
export type { Order, OrderCustomer, OrderItem, OrderStatus };

interface OrderState {
  orders: Order[];
  addOrder: (order: Order) => void;
  syncOrders: (serverOrders: Order[]) => void;
}

export const useOrderStore = create<OrderState>()(
  persist(
    (set) => ({
      orders: [],
      addOrder: (order) =>
        set((state) => ({
          orders: [order, ...state.orders.filter((existing) => existing.id !== order.id)],
        })),
      syncOrders: (serverOrders) =>
        set((state) => {
          const byId = new Map(serverOrders.map((o) => [o.id, o]));
          const updated = state.orders.map((local) => byId.get(local.id) ?? local);
          return { orders: updated };
        }),
    }),
    {
      name: 'paper-and-peach-orders',
      storage: createJSONStorage(() => safeStorage),
      skipHydration: true,
    }
  )
);
