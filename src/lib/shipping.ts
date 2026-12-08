// Data wilayah, validasi kode pos Indonesia, dan opsi pengiriman untuk checkout & validasi API.
export const REGIONS: Record<string, string[]> = {
  'DKI Jakarta': ['Jakarta Selatan', 'Jakarta Pusat', 'Jakarta Barat', 'Jakarta Utara', 'Jakarta Timur'],
  'Jawa Barat': ['Bandung', 'Bekasi', 'Bogor', 'Depok'],
  'Jawa Tengah': ['Semarang', 'Surakarta', 'Magelang'],
  'Jawa Timur': ['Surabaya', 'Sidoarjo', 'Malang', 'Gresik'],
};

interface PostalRange {
  min: number;
  max: number;
  prefixLabel: string;
  example: string;
}

export const CITY_POSTAL_RANGES: Record<string, PostalRange> = {
  Surabaya: { min: 60111, max: 60299, prefixLabel: '60xxx', example: '60294' },
  Sidoarjo: { min: 61211, max: 61285, prefixLabel: '612xx', example: '61256' },
  Malang: { min: 65111, max: 65163, prefixLabel: '651xx', example: '65141' },
  Gresik: { min: 61111, max: 61195, prefixLabel: '611xx', example: '61111' },
  'Jakarta Pusat': { min: 10110, max: 10750, prefixLabel: '10xxx', example: '10110' },
  'Jakarta Barat': { min: 11110, max: 11850, prefixLabel: '11xxx', example: '11470' },
  'Jakarta Selatan': { min: 12110, max: 12980, prefixLabel: '12xxx', example: '12190' },
  'Jakarta Timur': { min: 13110, max: 13960, prefixLabel: '13xxx', example: '13220' },
  'Jakarta Utara': { min: 14110, max: 14470, prefixLabel: '14xxx', example: '14240' },
  Bandung: { min: 40111, max: 40975, prefixLabel: '40xxx', example: '40115' },
  Bekasi: { min: 17111, max: 17730, prefixLabel: '17xxx', example: '17141' },
  Bogor: { min: 16111, max: 16969, prefixLabel: '16xxx', example: '16111' },
  Depok: { min: 16411, max: 16519, prefixLabel: '164xx-165xx', example: '16424' },
  Semarang: { min: 50111, max: 50279, prefixLabel: '50xxx', example: '50132' },
  Surakarta: { min: 57111, max: 57157, prefixLabel: '571xx', example: '57139' },
  Magelang: { min: 56111, max: 56555, prefixLabel: '56xxx', example: '56117' },
};

const PROVINCE_POSTAL_RANGES: Record<string, { min: number; max: number; prefixLabel: string }> = {
  'DKI Jakarta': { min: 10110, max: 14520, prefixLabel: '10xxx-14xxx' },
  'Jawa Barat': { min: 16110, max: 46476, prefixLabel: '16xxx-46xxx' },
  'Jawa Tengah': { min: 50111, max: 59583, prefixLabel: '50xxx-59xxx' },
  'Jawa Timur': { min: 60111, max: 69493, prefixLabel: '60xxx-69xxx' },
};

export function getCityPostalHint(city: string): string {
  const r = CITY_POSTAL_RANGES[city];
  if (!r) return '5 digit angka, tidak diawali 0';
  return `Wilayah ${city}: ${r.min}-${r.max} (mis. ${r.example})`;
}

/**
 * Validasi ketat kode pos Indonesia: wajib 5 digit, tidak diawali 0,
 * dan sesuai dengan rentang kota / provinsi yang dipilih.
 */
export function validateIndonesianPostalCode(
  rawPostalCode: string,
  province: string,
  city: string
): string | null {
  const code = rawPostalCode.trim();
  if (!/^\d{5}$/.test(code)) {
    return 'Kode pos wajib diisi 5 digit angka.';
  }
  if (code.startsWith('0')) {
    return 'Kode pos Indonesia tidak boleh diawali angka 0.';
  }

  const num = Number(code);
  const cityRange = CITY_POSTAL_RANGES[city];
  if (cityRange) {
    if (num < cityRange.min || num > cityRange.max) {
      return `Kode pos tidak sesuai dengan wilayah ${city} (harus ${cityRange.prefixLabel}, rentang ${cityRange.min}-${cityRange.max}).`;
    }
    return null;
  }

  const provRange = PROVINCE_POSTAL_RANGES[province];
  if (provRange && (num < provRange.min || num > provRange.max)) {
    return `Kode pos tidak sesuai dengan provinsi ${province} (harus ${provRange.prefixLabel}).`;
  }
  return null;
}

export type ShippingRateType = 'fixed' | 'driver_direct' | 'estimated';

export interface Courier {
  id: string;
  name: string;
  time: string;
  price: number;
  priceLabel?: string;
  rateType: ShippingRateType;
  rateBadge: string;
  note?: string;
  onlyCity?: string;
}

export const COURIERS: Courier[] = [
  {
    id: 'cod-upn',
    name: 'Ketemu di Sekitar UPN (COD)',
    time: 'Janjian lewat WhatsApp',
    price: 0,
    priceLabel: 'Gratis',
    rateType: 'fixed',
    rateBadge: 'Tarif Tetap · Gratis',
    note: 'Khusus area sekitar UPN Veteran Jatim, Surabaya. Bayar tunai saat ketemu, titik temu kita sepakati lewat WhatsApp.',
    onlyCity: 'Surabaya',
  },
  {
    id: 'own-ride',
    name: 'Ambil Pakai Gojek / Grab Sendiri',
    time: 'Setelah pesanan siap',
    price: 0,
    priceLabel: 'Bayar ke driver',
    rateType: 'driver_direct',
    rateBadge: 'Ongkir di Aplikasi Ojol',
    note: 'Admin kabari lewat WhatsApp begitu pesanan jadi. Kamu pesan ojol sendiri ke lokasi kami, ongkir dibayar langsung ke driver.',
  },
  {
    id: 'reg',
    name: 'JNE Reguler',
    time: 'Estimasi 2-3 hari',
    price: 15000,
    rateType: 'estimated',
    rateBadge: 'Perkiraan · Dicek Admin',
    note: 'Tarif perkiraan awal. Jika ongkir asli ke kecamatanmu berbeda, admin konfirmasi dulu lewat WhatsApp sebelum kamu bayar.',
  },
  {
    id: 'yes',
    name: 'JNE YES (Besok Sampai)',
    time: 'Estimasi 1 hari',
    price: 25000,
    rateType: 'estimated',
    rateBadge: 'Perkiraan · Dicek Admin',
    note: 'Tarif perkiraan awal. Ongkir pasti sesuai alamat dikonfirmasi admin lewat WhatsApp.',
  },
  {
    id: 'sameday',
    name: 'GoSend SameDay',
    time: 'Sampai hari yang sama',
    price: 20000,
    rateType: 'estimated',
    rateBadge: 'Perkiraan · Dicek Admin',
    note: 'Tergantung jarak dari Surabaya. Tarif pasti diinfokan admin saat konfirmasi WhatsApp.',
  },
];

export const isCourierAvailable = (c: Courier, city: string) => !c.onlyCity || c.onlyCity === city;

export const getCourierById = (id: string) => COURIERS.find((c) => c.id === id);
