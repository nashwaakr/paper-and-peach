import { WA_NUMBER, PAYMENT_METHODS } from '@/lib/config';
import { formatPrice } from '@/lib/pricing';
import type { Order } from '@/types/order';

/** Pesan konfirmasi pesanan yang sudah terisi, untuk dikirim ke admin lewat WhatsApp. */
export function buildWhatsAppLink(order: Order): string | null {
  if (!WA_NUMBER) return null;
  const method = PAYMENT_METHODS.find((m) => m.id === order.paymentMethod)?.label ?? order.paymentMethod;
  const lines = [
    `Halo Paper & Peach! Saya mau konfirmasi pesanan *#${order.id}*`,
    '',
    ...order.items.map(
      (i) => `• ${i.productName} (${i.shape}, ${i.size}, ${i.finish}) x${i.quantity} = ${formatPrice(i.pricePerUnit * i.quantity)}`
    ),
    '',
    order.shippingCost > 0
      ? `Ongkir (${order.shippingName}): ${formatPrice(order.shippingCost)}`
      : `Pengiriman: ${order.shippingName}`,
    `*Total: ${formatPrice(order.total)}*`,
    `Pembayaran: ${method}`,
    '',
    `Nama: ${order.customer.name}`,
    `Alamat: ${order.customer.address}, ${order.customer.city}, ${order.customer.province} ${order.customer.postalCode}`,
    order.customer.note ? `Catatan: ${order.customer.note}` : '',
    '',
    'File desain saya kirim di chat ini ya.',
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}
