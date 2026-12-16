import { WA_NUMBER, PAYMENT_METHODS } from '@/lib/config';
import { formatPrice } from '@/lib/pricing';
import type { Order } from '@/types/order';

/** Pesan konfirmasi pesanan yang sudah terisi otomatis untuk dikirim ke admin lewat WhatsApp. */
export function buildWhatsAppLink(order: Order): string {
  const method =
    PAYMENT_METHODS.find((m) => m.id === order.paymentMethod)?.label ?? order.paymentMethod;
  const lines = [
    `Halo Paper and Peach! Saya mau konfirmasi pesanan *#${order.id}*`,
    '',
    ...order.items.map(
      (i) =>
        `- ${i.productName} (${i.shape}, ${i.size}, ${i.finish}) x${i.quantity} = ${formatPrice(i.pricePerUnit * i.quantity)}`
    ),
    '',
    order.shippingCost > 0
      ? `Pengiriman (${order.shippingName}): ${formatPrice(order.shippingCost)}`
      : `Pengiriman: ${order.shippingName}`,
    `*Total: ${formatPrice(order.total)}*`,
    `Pembayaran: ${method}`,
    '',
    `Nama: ${order.customer.name}`,
    `Alamat: ${order.customer.address}, ${order.customer.city}, ${order.customer.province} ${order.customer.postalCode}`,
    order.customer.note ? `Catatan: ${order.customer.note}` : '',
    '',
    order.paymentMethod === 'qris'
      ? 'Saya sudah bayar lewat QRIS di website, berikut saya kirim bukti pembayarannya ya.'
      : order.paymentMethod === 'cod'
        ? 'Mohon info jadwal dan titik temu COD ya.'
        : 'Mohon info nomor rekening untuk pembayaran ya.',
  ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));

  const target = WA_NUMBER || '6285267788738';
  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}
