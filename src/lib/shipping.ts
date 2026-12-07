// Data wilayah & opsi pengiriman yang dipakai bersama oleh frontend checkout dan validasi backend.
export const REGIONS: Record<string, string[]> = {
  'DKI Jakarta': ['Jakarta Selatan', 'Jakarta Pusat', 'Jakarta Barat', 'Jakarta Utara', 'Jakarta Timur'],
  'Jawa Barat': ['Bandung', 'Bekasi', 'Bogor', 'Depok'],
  'Jawa Tengah': ['Semarang', 'Surakarta', 'Magelang'],
  'Jawa Timur': ['Surabaya', 'Sidoarjo', 'Malang', 'Gresik'],
};

export interface Courier {
  id: string;
  name: string;
  time: string;
  price: number;
  priceLabel?: string;
  note?: string;
  onlyCity?: string;
}

export const COURIERS: Courier[] = [
  {
    id: 'cod-upn',
    name: 'Sekitar UPN (Gratis Ongkir)',
    time: 'Janjian dengan admin',
    price: 0,
    priceLabel: 'Gratis',
    note: 'Bayar tunai saat bertemu. Hanya area sekitar UPN Veteran Jatim (kota Surabaya). Titik temu dikonfirmasi admin lewat WhatsApp.',
    onlyCity: 'Surabaya',
  },
  {
    id: 'own-ride',
    name: 'Gojek/Grab (pesan sendiri)',
    time: 'Setelah pesanan siap',
    price: 0,
    priceLabel: 'Ongkir tanggung sendiri',
    note: 'Admin kabari lewat WhatsApp kalau pesanan sudah siap. Kamu pesan Gojek/Grab sendiri untuk ambil ke lokasi kami, ongkir dibayar langsung ke driver.',
  },
  { id: 'reg', name: 'JNE Reguler', time: '2-3 Hari', price: 15000 },
  { id: 'yes', name: 'JNE YES', time: '1 Hari', price: 25000 },
  { id: 'sameday', name: 'GoSend SameDay', time: 'Hari ini', price: 20000 },
];

export const isCourierAvailable = (c: Courier, city: string) => !c.onlyCity || c.onlyCity === city;

export const getCourierById = (id: string) => COURIERS.find((c) => c.id === id);
