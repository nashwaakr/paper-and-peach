import { mockProducts } from '@/lib/data';
import { formatPrice, getUnitPrice } from '@/lib/pricing';
import type { ProductFinish, ProductShape } from '@/types/product';
import { getInkForAccent, type OriginalDesign } from '@/types/originalDesign';

export type HomeCategoryId = 'all' | 'original' | 'pins' | 'stickers' | 'photobooth';

export interface HomeCatalogItem {
  id: string;
  title: string;
  shortTitle: string;
  coverHeadline: string[];
  coverSubline: string;
  category: Exclude<HomeCategoryId, 'all' | 'original'>;
  categoryLabel: string;
  sizeLabel: string;
  shape: ProductShape;
  finish: ProductFinish;
  productId?: string;
  itemType?: 'original_brand' | 'custom_print';
  originalDesignId?: string;
  customImageUrl?: string;
  stock?: number;
  pricePerUnit: number;
  priceSummary: string;
  tiers: { qtyLabel: string; price: number }[];
  description: string;
  insideNote: string;
  actionHref: string;
  actionLabel: string;
  canQuickAdd: boolean;
  /** Semua pasangan coverBg + coverInk sudah diverifikasi lulus WCAG AA (>= 4.5:1) */
  coverBg: string;
  coverInk: string;
  spineBg: string;
  spineInk: string;
  posterStyle:
    | 'vermilion-type'
    | 'arch-grey-dot'
    | 'lilac-sun'
    | 'charcoal-kinetic'
    | 'ivory-red-block'
    | 'cobalt-contour'
    | 'yellow-spiral'
    | 'swiss-marks'
    | 'forest-editorial'
    | 'split-grid';
}

const pinProduct = mockProducts[0];
const dieCutProduct = mockProducts[1];
const sheetProduct = mockProducts[2];

function mapTiers(tiers: typeof pinProduct.pricingTiers) {
  return tiers.map((t) => ({
    qtyLabel: t.maxQty ? `${t.minQty}-${t.maxQty} pcs` : `${t.minQty}+ pcs`,
    price: t.pricePerUnit,
  }));
}

export const HOME_CATALOG: HomeCatalogItem[] = [
  {
    id: 'pin-32-round',
    title: 'Button Pin Bulat 32mm',
    shortTitle: 'Pin 32mm',
    coverHeadline: ['Pin', 'Bulat', '32mm'],
    coverSubline: 'Glossy · Custom',
    category: 'pins',
    categoryLabel: 'Button Pin',
    sizeLabel: '32mm',
    shape: 'round',
    finish: 'glossy',
    productId: pinProduct.id,
    pricePerUnit: getUnitPrice(pinProduct, 1),
    priceSummary: 'Mulai Rp5.000',
    tiers: mapTiers(pinProduct.pricingTiers),
    description:
      'Ukuran paling sering dipilih untuk totebag, jaket denim, dan lanyard. Cetak penuh hingga tepi bleed dengan laminasi glossy.',
    insideNote: 'Diameter 3,2 cm, sedikit lebih besar dari koin Rp500 (2,7 cm).',
    actionHref: '/studio?product=pin-custom&size=32mm&shape=round',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#EA431B',
    coverInk: '#141414',
    spineBg: '#C83512',
    spineInk: '#FFFFFF',
    posterStyle: 'vermilion-type',
  },
  {
    id: 'pin-25-mini',
    title: 'Mini Button Pin 25mm',
    shortTitle: 'Mini 25mm',
    coverHeadline: ['Mini', '25mm'],
    coverSubline: 'Matte · Koin',
    category: 'pins',
    categoryLabel: 'Button Pin',
    sizeLabel: '25mm',
    shape: 'round',
    finish: 'matte',
    productId: pinProduct.id,
    pricePerUnit: getUnitPrice(pinProduct, 1),
    priceSummary: 'Mulai Rp5.000',
    tiers: mapTiers(pinProduct.pricingTiers),
    description:
      'Pin mungil seukuran koin Rp500 untuk kerah baju, topi, atau koleksi beberapa pin sekaligus di satu tas.',
    insideNote: 'Diameter 2,5 cm. Cocok untuk ikon simpel dan ilustrasi minimalis.',
    actionHref: '/studio?product=pin-custom&size=25mm&shape=round',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#C6C5C1',
    coverInk: '#141414',
    spineBg: '#A9A8A3',
    spineInk: '#141414',
    posterStyle: 'arch-grey-dot',
  },
  {
    id: 'pin-58-holo',
    title: 'Button Pin Besar 58mm',
    shortTitle: 'Holo 58mm',
    coverHeadline: ['Holo', '58mm'],
    coverSubline: 'Holographic · 5,8cm',
    category: 'pins',
    categoryLabel: 'Button Pin',
    sizeLabel: '58mm',
    shape: 'round',
    finish: 'holographic',
    productId: pinProduct.id,
    pricePerUnit: getUnitPrice(pinProduct, 1),
    priceSummary: 'Mulai Rp5.000',
    tiers: mapTiers(pinProduct.pricingTiers),
    description:
      'Ukuran terbesar 5,8 cm dengan pilihan laminasi holographic agar detail ilustrasi dan teks tetap tajam.',
    insideNote: 'Diameter 5,8 cm, lebih tinggi dari sisi pendek kartu ATM (5,4 cm).',
    actionHref: '/studio?product=pin-custom&size=58mm&shape=round',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#141414',
    coverInk: '#E4FF45',
    spineBg: '#2A2A2A',
    spineInk: '#E4FF45',
    posterStyle: 'charcoal-kinetic',
  },
  {
    id: 'pin-44-square',
    title: 'Square Pin 44mm',
    shortTitle: 'Kotak 44mm',
    coverHeadline: ['Kotak', '44mm', 'Matte'],
    coverSubline: 'Cetak presisi',
    category: 'pins',
    categoryLabel: 'Button Pin',
    sizeLabel: '44mm',
    shape: 'square',
    finish: 'matte',
    productId: pinProduct.id,
    pricePerUnit: getUnitPrice(pinProduct, 1),
    priceSummary: 'Mulai Rp5.000',
    tiers: mapTiers(pinProduct.pricingTiers),
    description:
      'Pin kotak bersudut halus dengan permukaan matte lembut. Cocok untuk tipografi, foto, dan sampul album.',
    insideNote: 'Ukuran 4,4 x 4,4 cm. Permukaan matte mengurangi pantulan cahaya.',
    actionHref: '/studio?product=pin-custom&size=44mm&shape=square',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#FBFAF6',
    coverInk: '#141414',
    spineBg: '#E6E2D8',
    spineInk: '#141414',
    posterStyle: 'ivory-red-block',
  },
  {
    id: 'sticker-diecut-holo',
    title: 'Die-Cut Sticker Holo',
    shortTitle: 'Stiker Holo',
    coverHeadline: ['Holo', 'Vinyl'],
    coverSubline: 'Die-Cut · 44mm',
    category: 'stickers',
    categoryLabel: 'Stiker',
    sizeLabel: '44mm',
    shape: 'die-cut',
    finish: 'holographic',
    productId: dieCutProduct.id,
    pricePerUnit: getUnitPrice(dieCutProduct, 1),
    priceSummary: 'Mulai Rp3.000',
    tiers: mapTiers(dieCutProduct.pricingTiers),
    description:
      'Stiker potongan presisi berlapis efek holographic untuk dekorasi tutup laptop, buku catatan, dan koper.',
    insideNote: 'Bahan vinyl lentur dan rapi mengikuti kontur gambar.',
    actionHref: '/studio?product=sticker-diecut&size=44mm',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#F0E84B',
    coverInk: '#141414',
    spineBg: '#D4CC33',
    spineInk: '#141414',
    posterStyle: 'yellow-spiral',
  },
  {
    id: 'photobooth-grid2x2',
    title: 'Photobooth Grid 2x2',
    shortTitle: 'Grid 2x2',
    coverHeadline: ['GRID', '2x2'],
    coverSubline: '4 Pose · Kamera',
    category: 'photobooth',
    categoryLabel: 'Photobooth',
    sizeLabel: '2x2 Grid',
    shape: 'square',
    finish: 'glossy',
    pricePerUnit: 0,
    priceSummary: 'Gratis di browser',
    tiers: [],
    description:
      'Tata letak 4 foto berbentuk grid kotak yang bisa langsung diunduh atau dikirim ke Design Studio menjadi pin atau stiker.',
    insideNote: 'Hitung mundur otomatis 3-2-1 dengan mode cermin kamera depan.',
    actionHref: '/photobooth',
    actionLabel: 'Buka Photobooth',
    canQuickAdd: false,
    coverBg: '#FBFAF6',
    coverInk: '#141414',
    spineBg: '#141414',
    spineInk: '#FFFFFF',
    posterStyle: 'split-grid',
  },
  {
    id: 'sticker-sheet-a5',
    title: 'A5 Sticker Sheet',
    shortTitle: 'Sheet A5',
    coverHeadline: ['Sheet', 'A5', 'Kiss-Cut'],
    coverSubline: '1 Lembar Penuh',
    category: 'stickers',
    categoryLabel: 'Stiker',
    sizeLabel: 'A5',
    shape: 'sheet',
    finish: 'glossy',
    productId: sheetProduct.id,
    pricePerUnit: getUnitPrice(sheetProduct, 1),
    priceSummary: 'Mulai Rp15.000',
    tiers: mapTiers(sheetProduct.pricingTiers),
    description:
      'Satu lembar A5 berisi beberapa stiker kiss-cut siap kelupas. Praktis untuk jurnal, planner, dan paket suvenir.',
    insideNote: 'Pesan 10 lembar ke atas otomatis menjadi Rp12.000 per lembar.',
    actionHref: '/studio?product=sticker-sheet',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#FBFAF6',
    coverInk: '#141414',
    spineBg: '#DDD8CD',
    spineInk: '#141414',
    posterStyle: 'swiss-marks',
  },
  {
    id: 'photobooth-strip4',
    title: 'Photobooth 4-Cut Strip',
    shortTitle: '4-Cut Strip',
    coverHeadline: ['4-Cut', 'Photo', 'Strip'],
    coverSubline: 'Filter Real-Time',
    category: 'photobooth',
    categoryLabel: 'Photobooth',
    sizeLabel: '4 Pose',
    shape: 'sheet',
    finish: 'glossy',
    pricePerUnit: 0,
    priceSummary: 'Gratis di browser',
    tiers: [],
    description:
      'Ambil 4 pose beruntun langsung dari kamera perangkatmu dengan filter Warm Peach, Vintage, atau Hitam Putih. Foto tetap di perangkatmu.',
    insideNote: 'Hasil strip bisa langsung diunduh PNG atau dikirim ke Design Studio.',
    actionHref: '/photobooth',
    actionLabel: 'Buka Photobooth',
    canQuickAdd: false,
    coverBg: '#1B4B36',
    coverInk: '#FFFFFF',
    spineBg: '#123626',
    spineInk: '#FFFFFF',
    posterStyle: 'forest-editorial',
  },
  {
    id: 'pin-44-heart',
    title: 'Heart Pin 44mm',
    shortTitle: 'Heart 44mm',
    coverHeadline: ['Heart', '44mm'],
    coverSubline: 'Glossy · Siluet Hati',
    category: 'pins',
    categoryLabel: 'Button Pin',
    sizeLabel: '44mm',
    shape: 'heart',
    finish: 'glossy',
    productId: pinProduct.id,
    pricePerUnit: getUnitPrice(pinProduct, 1),
    priceSummary: 'Mulai Rp5.000',
    tiers: mapTiers(pinProduct.pricingTiers),
    description:
      'Siluet hati berukuran sedang 4,4 cm. Ideal untuk foto polaroid kecil, hadiah teman, atau ilustrasi karakter.',
    insideNote: 'Lebar 4,4 cm dengan ruang desain lega untuk foto dan teks pendek.',
    actionHref: '/studio?product=pin-custom&size=44mm&shape=heart',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#C9B5E8',
    coverInk: '#141414',
    spineBg: '#A992CF',
    spineInk: '#141414',
    posterStyle: 'lilac-sun',
  },
  {
    id: 'sticker-diecut-matte',
    title: 'Die-Cut Sticker Matte',
    shortTitle: 'Die-Cut',
    coverHeadline: ['Die-Cut', 'Matte'],
    coverSubline: 'Vinyl · 32mm',
    category: 'stickers',
    categoryLabel: 'Stiker',
    sizeLabel: '32mm',
    shape: 'die-cut',
    finish: 'matte',
    productId: dieCutProduct.id,
    pricePerUnit: getUnitPrice(dieCutProduct, 1),
    priceSummary: 'Mulai Rp3.000',
    tiers: mapTiers(dieCutProduct.pricingTiers),
    description:
      'Stiker vinyl potong mengikuti bentuk desain dengan tepi putih rapi. Tahan cipratan air untuk botol minum dan casing HP.',
    insideNote: 'Tersedia harga grosir Rp2.500/pcs mulai pemesanan 50 lembar.',
    actionHref: '/studio?product=sticker-diecut&size=32mm',
    actionLabel: 'Desain di Studio',
    canQuickAdd: true,
    coverBg: '#1B4FE0',
    coverInk: '#FFFFFF',
    spineBg: '#143DB3',
    spineInk: '#FFFFFF',
    posterStyle: 'cobalt-contour',
  },
];

export const HOME_CATEGORIES: { id: HomeCategoryId; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'original', label: 'Orisinal Brand' },
  { id: 'pins', label: 'Button Pin' },
  { id: 'stickers', label: 'Stiker' },
  { id: 'photobooth', label: 'Photobooth' },
];

/** Konversi baris Supabase original_designs menjadi item mockup 3D siap tampil di orbit/grid. */
export function originalDesignToHomeItem(design: OriginalDesign): HomeCatalogItem {
  const { ink, spine } = getInkForAccent(design.accentColor);
  const words = design.title.split(/\s+/).filter(Boolean);
  return {
    id: `orig-${design.id}`,
    title: design.title,
    shortTitle: design.title.slice(0, 16),
    coverHeadline: words.slice(0, 3),
    coverSubline: `Orisinal · ${design.sizeLabel}`,
    category: design.category,
    categoryLabel: 'Orisinal Brand',
    sizeLabel: design.sizeLabel,
    shape: design.shape,
    finish: design.finish,
    productId: design.category === 'stickers' ? 'sticker-diecut' : 'pin-custom',
    itemType: 'original_brand',
    originalDesignId: design.id,
    customImageUrl: design.imageUrl,
    stock: design.stock,
    pricePerUnit: design.price,
    priceSummary: formatPrice(design.price),
    tiers: [],
    description:
      design.description ||
      `Karya orisinal eksklusif Paper and Peach (${design.sizeLabel}, ${design.finish}). Stok tersedia: ${design.stock} pcs.`,
    insideNote: `Desain Orisinal Brand · Stok ${design.stock} pcs`,
    actionHref: `/shop?highlight=${encodeURIComponent(design.slug)}`,
    actionLabel: 'Lihat di Shop',
    canQuickAdd: design.stock > 0,
    coverBg: design.accentColor,
    coverInk: ink,
    spineBg: spine,
    spineInk: ink,
    posterStyle: 'vermilion-type',
  };
}

/** Membuat preview PNG asli di sisi browser saat pembeli klik Tambah Cepat ke Keranjang. */
export function renderSpecimenPng(item: HomeCatalogItem): string {
  if (typeof document === 'undefined') return '';
  const size = 360;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F4F1EA';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = item.coverBg;
  ctx.beginPath();
  if (item.shape === 'round') {
    ctx.arc(size / 2, size / 2, 136, 0, Math.PI * 2);
  } else {
    ctx.roundRect(48, 48, size - 96, size - 96, 28);
  }
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = '#FBFAF6';
  ctx.stroke();

  ctx.fillStyle = item.coverInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 40px sans-serif';
  ctx.fillText(item.sizeLabel, size / 2, size / 2 - 14);
  ctx.font = '600 22px sans-serif';
  ctx.fillText(item.shortTitle, size / 2, size / 2 + 32);

  return canvas.toDataURL('image/png');
}
