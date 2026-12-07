import type { ProductFinish, ProductShape } from '@/types/product';

export type PhotoLayout = 'single' | 'strip-3' | 'strip-4' | 'grid-4';
export type SingleAspect = '3:4' | '1:1';
export type FrameThemeId = 'warm-paper' | 'ink-black' | 'butter-pop' | 'checkerboard';
export type PrintMode = 'paper' | 'sticker' | 'pin';

export interface LayoutOption {
  id: PhotoLayout;
  label: string;
  poses: number;
  summary: string;
  paperSizeLabel: string;
  paperBasePrice: number;
}

export interface FrameTheme {
  id: FrameThemeId;
  label: string;
  description: string;
  bg: string;
  text: string;
  subText: string;
  border: string;
  swatchBg: string;
  swatchAccent: string;
}

export interface PhotoFilterOption {
  id: string;
  label: string;
  css: string;
  swatchGradient: string;
}

export interface PrintSizeOption {
  id: string;
  label: string;
  detail: string;
  price: number;
}

export const PHOTO_LAYOUTS: LayoutOption[] = [
  {
    id: 'single',
    label: 'Foto Tunggal',
    poses: 1,
    summary: '1 pose, rasio 3:4 atau 1:1',
    paperSizeLabel: 'Kartu 10x15 cm',
    paperBasePrice: 15000,
  },
  {
    id: 'strip-3',
    label: 'Strip Klasik',
    poses: 3,
    summary: '3 pose vertikal 1x3',
    paperSizeLabel: 'Strip 5x15 cm',
    paperBasePrice: 12000,
  },
  {
    id: 'strip-4',
    label: 'Strip Vertikal',
    poses: 4,
    summary: '4 pose vertikal 1x4',
    paperSizeLabel: 'Strip 5x15 cm',
    paperBasePrice: 14000,
  },
  {
    id: 'grid-4',
    label: 'Grid 2x2',
    poses: 4,
    summary: '4 pose kotak 2x2',
    paperSizeLabel: 'Kartu 10x15 cm',
    paperBasePrice: 16000,
  },
];

export const FRAME_THEMES: FrameTheme[] = [
  {
    id: 'warm-paper',
    label: 'Kertas Hangat',
    description: 'Kertas editorial dengan garis tipis dan tanggal',
    bg: '#F4F1EA',
    text: '#141414',
    subText: '#5C5953',
    border: 'rgba(20, 20, 20, 0.22)',
    swatchBg: '#F4F1EA',
    swatchAccent: '#141414',
  },
  {
    id: 'ink-black',
    label: 'Hitam Editorial',
    description: 'Bingkai hitam pekat dengan tipografi putih',
    bg: '#141414',
    text: '#FFFFFF',
    subText: '#D4D0C8',
    border: 'rgba(255, 255, 255, 0.24)',
    swatchBg: '#141414',
    swatchAccent: '#FFFFFF',
  },
  {
    id: 'butter-pop',
    label: 'Kuning Mentega',
    description: 'Kuning cerah dengan garis tepi hitam tegas',
    bg: '#FFE066',
    text: '#141414',
    subText: '#2E2B22',
    border: '#141414',
    swatchBg: '#FFE066',
    swatchAccent: '#141414',
  },
  {
    id: 'checkerboard',
    label: 'Kotak Grafis',
    description: 'Motif papan catur halus di sekeliling bingkai',
    bg: '#FBFAF6',
    text: '#141414',
    subText: '#5C5953',
    border: '#141414',
    swatchBg: '#FBFAF6',
    swatchAccent: '#141414',
  },
];

export const PHOTO_FILTERS: PhotoFilterOption[] = [
  {
    id: 'none',
    label: 'Alami',
    css: 'none',
    swatchGradient: 'linear-gradient(135deg, #E8DFD1 0%, #C8B9A6 100%)',
  },
  {
    id: 'warm',
    label: 'Hangat',
    css: 'sepia(24%) saturate(118%) brightness(103%) contrast(103%)',
    swatchGradient: 'linear-gradient(135deg, #F2D0A9 0%, #D99B66 100%)',
  },
  {
    id: 'bw',
    label: 'Hitam Putih',
    css: 'grayscale(100%) contrast(112%)',
    swatchGradient: 'linear-gradient(135deg, #E5E5E5 0%, #262626 100%)',
  },
  {
    id: 'vintage',
    label: 'Film Klasik',
    css: 'sepia(18%) contrast(108%) brightness(104%) saturate(90%)',
    swatchGradient: 'linear-gradient(135deg, #E5D4B3 0%, #8F7C64 100%)',
  },
  {
    id: 'soft',
    label: 'Lembut',
    css: 'brightness(106%) contrast(94%) saturate(108%)',
    swatchGradient: 'linear-gradient(135deg, #F7ECE1 0%, #DEC8B8 100%)',
  },
];

export const PAPER_FINISHES: { id: ProductFinish; label: string; extraPrice: number }[] = [
  { id: 'glossy', label: 'Kertas Glossy', extraPrice: 0 },
  { id: 'matte', label: 'Kertas Matte', extraPrice: 2000 },
];

export const STICKER_SIZES: PrintSizeOption[] = [
  { id: '5 cm', label: '5 cm', detail: 'Pas untuk casing HP dan botol minum', price: 5000 },
  { id: '7 cm', label: '7 cm', detail: 'Ukuran populer untuk laptop dan buku', price: 8000 },
  { id: 'Lembar A6', label: 'Lembar A6', detail: 'Format lembar utuh untuk strip dan grid', price: 14000 },
];

export const STICKER_FINISHES: { id: ProductFinish; label: string; extraPrice: number }[] = [
  { id: 'glossy', label: 'Vinyl Glossy', extraPrice: 0 },
  { id: 'matte', label: 'Vinyl Matte', extraPrice: 1000 },
];

export const PIN_SIZES: PrintSizeOption[] = [
  { id: '44 mm', label: '44 mm', detail: 'Ukuran sedang, serbaguna di tas atau jaket', price: 7000 },
  { id: '58 mm', label: '58 mm', detail: 'Ukuran besar, detail wajah terlihat jelas', price: 9000 },
];

export const PIN_FINISHES: { id: ProductFinish; label: string; extraPrice: number }[] = [
  { id: 'glossy', label: 'Laminasi Glossy', extraPrice: 0 },
  { id: 'matte', label: 'Laminasi Matte', extraPrice: 1000 },
];

export function getLayoutOption(layout: PhotoLayout): LayoutOption {
  return PHOTO_LAYOUTS.find((l) => l.id === layout) ?? PHOTO_LAYOUTS[0];
}

export function getFrameTheme(id: FrameThemeId): FrameTheme {
  return FRAME_THEMES.find((t) => t.id === id) ?? FRAME_THEMES[0];
}

export function getPrintShape(mode: PrintMode, layout: PhotoLayout): ProductShape {
  if (mode === 'pin') return 'round';
  if (mode === 'sticker') {
    return layout === 'single' ? 'die-cut' : 'kiss-cut';
  }
  return 'sheet';
}

export function getPhotoboothUnitPrice(params: {
  mode: PrintMode;
  layout: PhotoLayout;
  size: string;
  finish: ProductFinish;
}): number {
  const { mode, layout, size, finish } = params;
  if (mode === 'paper') {
    const layoutOpt = getLayoutOption(layout);
    const finishOpt = PAPER_FINISHES.find((f) => f.id === finish);
    return layoutOpt.paperBasePrice + (finishOpt?.extraPrice ?? 0);
  }
  if (mode === 'sticker') {
    const sizeOpt = STICKER_SIZES.find((s) => s.id === size) ?? STICKER_SIZES[0];
    const finishOpt = STICKER_FINISHES.find((f) => f.id === finish);
    return sizeOpt.price + (finishOpt?.extraPrice ?? 0);
  }
  const pinOpt = PIN_SIZES.find((s) => s.id === size) ?? PIN_SIZES[0];
  const finishOpt = PIN_FINISHES.find((f) => f.id === finish);
  return pinOpt.price + (finishOpt?.extraPrice ?? 0);
}

export function formatIndonesianDateStamp(date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
