/**
 * Pengaturan toko. Bisa ditimpa lewat variabel lingkungan:
 *   NEXT_PUBLIC_WA_NUMBER=6285267788738 (format internasional tanpa + atau spasi)
 */
const DEFAULT_STORE_WA = '6285267788738';
export const WA_NUMBER = (process.env.NEXT_PUBLIC_WA_NUMBER || DEFAULT_STORE_WA).replace(/\D/g, '');

export const PAYMENT_METHODS = [
  {
    id: 'transfer',
    label: 'Transfer Bank',
    description: 'Nomor rekening dikirim admin lewat WhatsApp setelah pesanan masuk.',
  },
  {
    id: 'qris',
    label: 'QRIS',
    description: 'Bayar lewat e-wallet atau m-banking. Kode QRIS dikirim admin lewat WhatsApp.',
  },
  {
    id: 'cod',
    label: 'COD (Bayar di tempat)',
    description: 'Bayar tunai saat ketemu. Khusus area sekitar UPN Veteran Jatim, Surabaya.',
  },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id'];
