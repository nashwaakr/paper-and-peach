import type { PhotoLayout } from '@/lib/photoboothConfig';

export type PhotoboothFrameLayoutType =
  | 'single_1'
  | 'strip_3'
  | 'strip_4'
  | 'grid_2x2'
  | 'twin_strip';

/** Koordinat slot foto terdeteksi dalam skala ternormalisasi 0..1 terhadap kanvas frame. */
export interface FrameSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Jika terisi, slot ini menduplikasi foto dari indeks pose sumber (mis. mode Twin Strip). */
  duplicateOf?: number;
}

export interface PhotoboothFrame {
  id: string;
  name: string;
  layoutType: PhotoboothFrameLayoutType;
  frameImageUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  slots: FrameSlot[];
  isTwinStrip: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PhotoboothFrameRow {
  id: string;
  name: string;
  layout_type: PhotoboothFrameLayoutType;
  frame_image_url: string;
  canvas_width: number;
  canvas_height: number;
  slots: unknown;
  is_twin_strip: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FrameLayoutSpec {
  id: PhotoboothFrameLayoutType;
  label: string;
  recommendedSize: string;
  defaultPoses: number;
  paperSizeLabel: string;
  description: string;
}

export const FRAME_LAYOUT_SPECS: FrameLayoutSpec[] = [
  {
    id: 'single_1',
    label: '1 Pose',
    recommendedSize: '1080 x 1350 px',
    defaultPoses: 1,
    paperSizeLabel: 'Kartu 10x15 cm',
    description: 'Kartu foto tunggal rasio 4:5 atau 3:4',
  },
  {
    id: 'strip_3',
    label: 'Strip 3 Pose',
    recommendedSize: '600 x 1800 px',
    defaultPoses: 3,
    paperSizeLabel: 'Strip 5x15 cm',
    description: 'Photo strip vertikal 3 lubang foto',
  },
  {
    id: 'strip_4',
    label: 'Strip 4 Pose',
    recommendedSize: '600 x 1800 px',
    defaultPoses: 4,
    paperSizeLabel: 'Strip 5x15 cm',
    description: 'Photo strip klasik 4 lubang foto',
  },
  {
    id: 'grid_2x2',
    label: 'Grid 2x2',
    recommendedSize: '1200 x 1800 px',
    defaultPoses: 4,
    paperSizeLabel: 'Kartu 10x15 cm',
    description: 'Kartu pos 4 lubang dalam susunan 2x2',
  },
  {
    id: 'twin_strip',
    label: 'Strip Ganda (Twin)',
    recommendedSize: '1200 x 1800 px',
    defaultPoses: 3,
    paperSizeLabel: 'Kartu 10x15 cm',
    description: '2 strip berdampingan dengan foto terduplikasi kiri dan kanan',
  },
];

export function getFrameLayoutSpec(layoutType: PhotoboothFrameLayoutType): FrameLayoutSpec {
  return FRAME_LAYOUT_SPECS.find((s) => s.id === layoutType) ?? FRAME_LAYOUT_SPECS[2];
}

export function sanitizeFrameSlots(raw: unknown): FrameSlot[] {
  if (!Array.isArray(raw)) return [];
  const out: FrameSlot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const x = Number(obj.x);
    const y = Number(obj.y);
    const width = Number(obj.width);
    const height = Number(obj.height);
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      continue;
    }
    const slot: FrameSlot = {
      x: Math.max(0, Math.min(1, Number(x.toFixed(4)))),
      y: Math.max(0, Math.min(1, Number(y.toFixed(4)))),
      width: Math.max(0.02, Math.min(1, Number(width.toFixed(4)))),
      height: Math.max(0.02, Math.min(1, Number(height.toFixed(4)))),
    };
    if (typeof obj.duplicateOf === 'number' && Number.isInteger(obj.duplicateOf) && obj.duplicateOf >= 0) {
      slot.duplicateOf = obj.duplicateOf;
    }
    out.push(slot);
  }
  return out;
}

export function mapPhotoboothFrameRow(row: PhotoboothFrameRow): PhotoboothFrame {
  return {
    id: row.id,
    name: row.name,
    layoutType: row.layout_type,
    frameImageUrl: row.frame_image_url,
    canvasWidth: Number(row.canvas_width) || 600,
    canvasHeight: Number(row.canvas_height) || 1800,
    slots: sanitizeFrameSlots(row.slots),
    isTwinStrip: Boolean(row.is_twin_strip),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Jumlah pose unik yang harus diambil kamera untuk frame ini (mengabaikan slot duplikat Twin Strip). */
export function getUniquePoseCount(frame: Pick<PhotoboothFrame, 'slots' | 'layoutType' | 'isTwinStrip'>): number {
  if (frame.slots.length > 0) {
    const primaryCount = frame.slots.filter((s) => s.duplicateOf === undefined).length;
    if (primaryCount > 0) return primaryCount;
    return frame.isTwinStrip ? Math.max(1, Math.ceil(frame.slots.length / 2)) : frame.slots.length;
  }
  return getFrameLayoutSpec(frame.layoutType).defaultPoses;
}

/** Pemetaan tipe layout frame admin ke tipe layout harga cetak. */
export function frameLayoutToPricingLayout(layoutType: PhotoboothFrameLayoutType): PhotoLayout {
  if (layoutType === 'single_1') return 'single';
  if (layoutType === 'strip_3') return 'strip-3';
  if (layoutType === 'strip_4') return 'strip-4';
  return 'grid-4';
}
