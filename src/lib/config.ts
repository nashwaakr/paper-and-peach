/**
 * Pengaturan toko. Bisa ditimpa lewat variabel lingkungan:
 *   NEXT_PUBLIC_WA_NUMBER=6285267788738 (format internasional tanpa + atau spasi)
 */
const DEFAULT_STORE_WA = '6285267788738';
export const WA_NUMBER = (process.env.NEXT_PUBLIC_WA_NUMBER || DEFAULT_STORE_WA).replace(/\D/g, '');

export const DEFAULT_QRIS_SETTINGS = {
  qrisImageUrl: '/qris/qris-default.jpg',
  merchantName: 'FLEURASHA, FLOWER AND GIF',
  nmid: 'ID1025450134776',
} as const;

export interface QrisSettings {
  qrisImageUrl: string;
  merchantName: string;
  nmid: string;
  source: 'supabase' | 'default';
  updatedAt?: string;
}

export const PAYMENT_METHODS = [
  {
    id: 'qris',
    label: 'QRIS (Bayar Langsung di Web)',
    description: 'Scan QRIS langsung di halaman ini lewat GoPay, OVO, DANA, ShopeePay, atau m-banking.',
  },
  {
    id: 'transfer',
    label: 'Transfer Bank',
    description: 'Nomor rekening dikirim admin lewat WhatsApp setelah pesanan masuk.',
  },
  {
    id: 'cod',
    label: 'COD (Bayar di tempat)',
    description: 'Bayar tunai saat ketemu. Khusus area sekitar UPN Veteran Jatim, Surabaya.',
  },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id'];
