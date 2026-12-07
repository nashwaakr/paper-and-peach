import type { ProductFinish, ProductShape } from '@/types/product';

export type OriginalDesignCategory = 'pins' | 'stickers';

export interface OriginalDesign {
  id: string;
  title: string;
  slug: string;
  category: OriginalDesignCategory;
  shape: ProductShape;
  sizeLabel: string;
  finish: ProductFinish;
  price: number;
  stock: number;
  description: string;
  imageUrl: string;
  accentColor: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OriginalDesignRow {
  id: string;
  title: string;
  slug: string;
  category: string;
  shape: string;
  size_label: string;
  finish: string;
  price: number;
  stock: number;
  description: string;
  image_url: string;
  accent_color: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export function mapOriginalDesignRow(row: OriginalDesignRow): OriginalDesign {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    category: row.category === 'stickers' ? 'stickers' : 'pins',
    shape: (row.shape as ProductShape) || 'round',
    sizeLabel: row.size_label || '32mm',
    finish: (row.finish as ProductFinish) || 'glossy',
    price: Number(row.price ?? 0),
    stock: Number(row.stock ?? 0),
    description: row.description ?? '',
    imageUrl: row.image_url,
    accentColor: row.accent_color || '#EA431B',
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Pilihan warna aksen kartu 3D yang seluruhnya telah diuji kontras WCAG AA (>= 4.5:1). */
export const ACCENT_COLOR_PRESETS = [
  { hex: '#EA431B', ink: '#141414', spine: '#C83512', label: 'Vermilion' },
  { hex: '#1B4FE0', ink: '#FFFFFF', spine: '#143DB3', label: 'Cobalt' },
  { hex: '#F0E84B', ink: '#141414', spine: '#D4CC33', label: 'Kuning Sinyal' },
  { hex: '#1B4B36', ink: '#FFFFFF', spine: '#123626', label: 'Hijau Hutan' },
  { hex: '#C9B5E8', ink: '#141414', spine: '#A992CF', label: 'Lilac' },
  { hex: '#141414', ink: '#E4FF45', spine: '#2A2A2A', label: 'Charcoal' },
  { hex: '#C6C5C1', ink: '#141414', spine: '#A9A8A3', label: 'Abu Arsitektur' },
  { hex: '#FBFAF6', ink: '#141414', spine: '#DFDCD3', label: 'Kertas Ivory' },
] as const;

export function getInkForAccent(hex: string): { ink: string; spine: string } {
  const found = ACCENT_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === hex.toLowerCase());
  if (found) return { ink: found.ink, spine: found.spine };
  return { ink: '#141414', spine: '#5C5953' };
}
