/**
 * Pengaturan toko. Isi lewat file .env.local (lihat README):
 *   NEXT_PUBLIC_WA_NUMBER=628123456789   (format internasional, tanpa + atau spasi)
 */
export const WA_NUMBER = (process.env.NEXT_PUBLIC_WA_NUMBER ?? '').replace(/\D/g, '');

export const PAYMENT_METHODS = [
  {
    id: 'transfer',
    label: 'Bank Transfer',
    description: 'Transfer manual. Detail rekening dikirim admin lewat WhatsApp setelah pesanan dibuat.',
  },
  {
    id: 'qris',
    label: 'QRIS',
    description: 'Bayar lewat e-wallet atau m-banking. Kode QRIS dikirim admin lewat WhatsApp.',
  },
  {
    id: 'cod',
    label: 'COD (Bayar di tempat)',
    description: 'Bayar tunai saat pesanan diserahkan. Hanya untuk pengiriman COD sekitar UPN.',
  },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id'];
