import {
  normalizeOrderStatus,
  type Order,
  type OrderItem,
  type OrderStats,
} from '@/types/order';
import type { PaymentMethodId } from '@/lib/config';

export interface SupabaseOrderItemRow {
  id: string;
  order_id: string;
  item_type?: string | null;
  original_design_id?: string | null;
  product_id?: string | null;
  product_name: string;
  category?: string | null;
  shape: string;
  size_label: string;
  finish: string;
  quantity: number;
  price_per_unit: number;
  thumbnail_url?: string | null;
  design_file_url?: string | null;
}

export interface SupabaseOrderRow {
  id: string;
  status: string;
  subtotal: number;
  shipping_id?: string | null;
  shipping_name: string;
  shipping_cost: number;
  total: number;
  payment_method: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  customer_address: string;
  customer_city: string;
  customer_province: string;
  customer_postal_code: string;
  customer_note?: string | null;
  resi?: string | null;
  scheduled_date?: string | null;
  created_at: string;
  updated_at?: string | null;
  order_items?: SupabaseOrderItemRow[] | null;
}

export function mapSupabaseOrderRow(row: SupabaseOrderRow): Order {
  const items: OrderItem[] = (row.order_items ?? []).map((it) => ({
    id: String(it.id),
    itemType: it.item_type === 'original_brand' ? 'original_brand' : 'custom_print',
    originalDesignId: it.original_design_id ?? undefined,
    productId: it.product_id ?? undefined,
    productName: it.product_name,
    category: it.category ?? undefined,
    shape: it.shape || 'round',
    size: it.size_label || '-',
    finish: it.finish || 'glossy',
    quantity: Number(it.quantity ?? 1),
    pricePerUnit: Number(it.price_per_unit ?? 0),
    thumbnail: it.thumbnail_url || it.design_file_url || '',
    designFileUrl: it.design_file_url ?? undefined,
  }));

  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    scheduledDate: row.scheduled_date ?? row.created_at.slice(0, 10),
    status: normalizeOrderStatus(row.status),
    items,
    subtotal: Number(row.subtotal ?? 0),
    shippingId: row.shipping_id ?? undefined,
    shippingName: row.shipping_name,
    shippingCost: Number(row.shipping_cost ?? 0),
    total: Number(row.total ?? 0),
    paymentMethod: (row.payment_method as PaymentMethodId) || 'transfer',
    customer: {
      name: row.customer_name,
      phone: row.customer_phone,
      email: row.customer_email ?? undefined,
      address: row.customer_address,
      city: row.customer_city,
      province: row.customer_province,
      postalCode: row.customer_postal_code,
      note: row.customer_note ?? '',
    },
    resi: row.resi ?? '',
  };
}

export function computeSupabaseOrderStats(orders: Order[]): OrderStats {
  let totalRevenue = 0;
  let inProduction = 0;
  let awaitingPayment = 0;
  let completedOrders = 0;
  let originalUnitsSold = 0;
  let customUnitsSold = 0;

  for (const order of orders) {
    if (order.status !== 'cancelled') {
      totalRevenue += order.total;
      for (const item of order.items) {
        if (item.itemType === 'original_brand') {
          originalUnitsSold += item.quantity;
        } else {
          customUnitsSold += item.quantity;
        }
      }
    }
    if (order.status === 'in_production') inProduction += 1;
    if (order.status === 'awaiting_payment') awaitingPayment += 1;
    if (order.status === 'completed') completedOrders += 1;
  }

  return {
    totalOrders: orders.length,
    totalRevenue,
    inProduction,
    awaitingPayment,
    completedOrders,
    originalUnitsSold,
    customUnitsSold,
  };
}
