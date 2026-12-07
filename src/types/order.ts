import type { PaymentMethodId } from '@/lib/config';

export type OrderStatus =
  | 'awaiting_payment'
  | 'processing'
  | 'in_production'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export type OrderItemType = 'original_brand' | 'custom_print';

export const ORDER_STATUS_LIST: OrderStatus[] = [
  'awaiting_payment',
  'processing',
  'in_production',
  'shipped',
  'completed',
  'cancelled',
];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: 'Menunggu Pembayaran',
  processing: 'Diproses',
  in_production: 'Dalam Produksi',
  shipped: 'Dikirim',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export function normalizeOrderStatus(status: string): OrderStatus {
  if (status === 'paid') return 'processing';
  if (status === 'done') return 'completed';
  if (ORDER_STATUS_LIST.includes(status as OrderStatus)) {
    return status as OrderStatus;
  }
  return 'awaiting_payment';
}

export interface OrderItem {
  id: string;
  itemType: OrderItemType;
  originalDesignId?: string;
  productId?: string;
  productName: string;
  category?: string;
  shape: string;
  size: string;
  finish: string;
  quantity: number;
  pricePerUnit: number;
  thumbnail: string;
  designFileUrl?: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  note: string;
}

export interface Order {
  id: string;
  createdAt: string;
  updatedAt: string;
  scheduledDate?: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shippingId?: string;
  shippingName: string;
  shippingCost: number;
  total: number;
  paymentMethod: PaymentMethodId;
  customer: OrderCustomer;
  resi: string;
}

export interface OrderStats {
  totalOrders: number;
  totalRevenue: number;
  inProduction: number;
  awaitingPayment: number;
  completedOrders: number;
  originalUnitsSold: number;
  customUnitsSold: number;
}

export interface CreateOrderItemInput {
  itemType?: OrderItemType;
  originalDesignId?: string;
  productId?: string;
  productName: string;
  category?: string;
  shape: string;
  size: string;
  finish: string;
  quantity: number;
  pricePerUnit?: number;
  thumbnail?: string;
  designImageUrl?: string;
}

export interface CreateOrderInput {
  items: CreateOrderItemInput[];
  shippingId: string;
  paymentMethod: PaymentMethodId;
  customer: OrderCustomer;
}

export interface UpdateOrderInput {
  status?: OrderStatus;
  resi?: string;
  scheduledDate?: string;
}

export type OrderStreamEvent =
  | { type: 'connected'; timestamp: string }
  | { type: 'order_created'; order: Order }
  | { type: 'order_updated'; order: Order }
  | { type: 'order_deleted'; orderId: string };
