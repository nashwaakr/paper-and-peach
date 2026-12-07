import type { FrameSlot, PhotoboothFrameLayoutType } from '@/types/photoboothFrame';

export interface PixelBufferLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface FrameStructureResult {
  slots: FrameSlot[];
  detectedLayout: PhotoboothFrameLayoutType | null;
  isTwinStrip: boolean;
  hasTransparency: boolean;
  transparentPixelCount: number;
  transparentPercent: number;
  canvasWidth: number;
  canvasHeight: number;
}

export type DetectionResult = FrameStructureResult;

/**
 * Menerapkan atau melepas penomoran duplikasi kolom kiri -> kanan untuk mode Twin Strip.
 * Mengembalikan daftar slot baru dengan properti `duplicateOf` yang bersih.
 */
export function applyTwinStripPairing(slots: FrameSlot[], isTwinStrip: boolean): FrameSlot[] {
  if (slots.length === 0) return [];

  const clean = slots.map(({ x, y, width, height }) => ({
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  }));

  if (!isTwinStrip || clean.length < 2) {
    // Urutkan dalam urutan baca alami (baris demi baris, kiri ke kanan)
    return [...clean].sort((a, b) => {
      const cyA = a.y + a.height / 2;
      const cyB = b.y + b.height / 2;
      if (Math.abs(cyA - cyB) > 0.08) return cyA - cyB;
      return a.x - b.x;
    });
  }

  // Bagi ke kolom kiri dan kanan berdasarkan titik tengah X
  const leftCol = clean
    .filter((s) => s.x + s.width / 2 < 0.5)
    .sort((a, b) => a.y - b.y);
  const rightCol = clean
    .filter((s) => s.x + s.width / 2 >= 0.5)
    .sort((a, b) => a.y - b.y);

  // Bila semua kotak ada di satu sisi, bagi merata dua kelompok saja
  if (leftCol.length === 0 || rightCol.length === 0) {
    const sorted = [...clean].sort((a, b) => a.y - b.y || a.x - b.x);
    const half = Math.ceil(sorted.length / 2);
    return sorted.map((s, idx) =>
      idx >= half ? { ...s, duplicateOf: idx - half } : s
    );
  }

  const pairedRight: FrameSlot[] = rightCol.map((slot, idx) => {
    const cy = slot.y + slot.height / 2;
    let bestLeftIdx = Math.min(idx, leftCol.length - 1);
    let bestDist = Infinity;
    leftCol.forEach((lSlot, lIdx) => {
      const dist = Math.abs(lSlot.y + lSlot.height / 2 - cy);
      if (dist < bestDist) {
        bestDist = dist;
        bestLeftIdx = lIdx;
      }
    });
    return { ...slot, duplicateOf: bestLeftIdx };
  });

  return [...leftCol, ...pairedRight];
}

function countDistinctRows(boxes: FrameSlot[], rowTolerance = 0.11): number {
  if (boxes.length === 0) return 0;
  const centersY = boxes
    .map((b) => b.y + b.height / 2)
    .sort((a, b) => a - b);

  let rows = 1;
  let rowAnchor = centersY[0];
  for (let i = 1; i < centersY.length; i++) {
    if (centersY[i] - rowAnchor > rowTolerance) {
      rows += 1;
      rowAnchor = centersY[i];
    }
  }
  return rows;
}

/**
 * Mengklasifikasikan tipe layout dan status Twin Strip secara otomatis berdasarkan
 * jumlah dan susunan geometri lubang transparan yang terdeteksi.
 */
function classifyFrameGeometry(rawBoxes: FrameSlot[]): {
  layoutType: PhotoboothFrameLayoutType | null;
  isTwinStrip: boolean;
} {
  const n = rawBoxes.length;
  if (n === 0) return { layoutType: null, isTwinStrip: false };
  if (n === 1) return { layoutType: 'single_1', isTwinStrip: false };

  const leftCol = rawBoxes.filter((b) => b.x + b.width / 2 < 0.5);
  const rightCol = rawBoxes.filter((b) => b.x + b.width / 2 >= 0.5);

  const avgLeftX =
    leftCol.length > 0
      ? leftCol.reduce((sum, b) => sum + (b.x + b.width / 2), 0) / leftCol.length
      : 0;
  const avgRightX =
    rightCol.length > 0
      ? rightCol.reduce((sum, b) => sum + (b.x + b.width / 2), 0) / rightCol.length
      : 0;

  const hasTwoSymmetricCols =
    leftCol.length > 0 &&
    rightCol.length > 0 &&
    leftCol.length === rightCol.length &&
    avgLeftX < 0.45 &&
    avgRightX > 0.55;

  const rowCount = countDistinctRows(rawBoxes);

  // 6 atau 8 lubang dalam 2 kolom simetris kiri & kanan -> Twin Strip
  if ((n === 6 || n === 8) && hasTwoSymmetricCols) {
    return { layoutType: 'twin_strip', isTwinStrip: true };
  }

  // 4 lubang dalam 2 kolom x 2 baris -> Grid 2x2
  if (n === 4 && hasTwoSymmetricCols && rowCount === 2) {
    return { layoutType: 'grid_2x2', isTwinStrip: false };
  }

  // 4 lubang dalam 1 kolom vertikal -> Strip 4 Pose
  if (n === 4 && !hasTwoSymmetricCols) {
    return { layoutType: 'strip_4', isTwinStrip: false };
  }

  // 3 lubang dalam 1 kolom vertikal -> Strip 3 Pose
  if (n === 3 && !hasTwoSymmetricCols) {
    return { layoutType: 'strip_3', isTwinStrip: false };
  }

  // Kasus tambahan yang wajar: genap >= 6 dua kolom simetris -> Twin Strip
  if (n >= 6 && n % 2 === 0 && hasTwoSymmetricCols) {
    return { layoutType: 'twin_strip', isTwinStrip: true };
  }

  // Fallback geometri terdekat
  if (hasTwoSymmetricCols) {
    return { layoutType: 'grid_2x2', isTwinStrip: false };
  }
  return {
    layoutType: n >= 4 ? 'strip_4' : 'strip_3',
    isTwinStrip: false,
  };
}

/**
 * Menganalisis ImageData dari PNG frame menggunakan Connected-Component Labeling (alpha < 40),
 * menyaring noise < 2% luas kanvas, mendeteksi status transparansi, serta otomatis
 * mengklasifikasikan tipe layout & mode Twin Strip.
 */
export function detectFrameStructure(
  imageData: PixelBufferLike,
  options?: {
    isTwinStrip?: boolean;
    alphaThreshold?: number;
    naturalWidth?: number;
    naturalHeight?: number;
  }
): FrameStructureResult {
  const { data, width: scanW, height: scanH } = imageData;
  const naturalW = options?.naturalWidth ?? scanW;
  const naturalH = options?.naturalHeight ?? scanH;
  const alphaThreshold = options?.alphaThreshold ?? 40;

  const totalPixels = scanW * scanH;
  let transparentPixelCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    if (data[i * 4 + 3] < alphaThreshold) {
      transparentPixelCount += 1;
    }
  }

  const transparentPercent =
    totalPixels > 0 ? Number(((transparentPixelCount / totalPixels) * 100).toFixed(1)) : 0;

  if (transparentPixelCount === 0) {
    return {
      slots: [],
      detectedLayout: null,
      isTwinStrip: false,
      hasTransparency: false,
      transparentPixelCount: 0,
      transparentPercent: 0,
      canvasWidth: naturalW,
      canvasHeight: naturalH,
    };
  }

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const rawBoxes: FrameSlot[] = [];

  // Saring noise kecil di bawah 2% luas kanvas
  const minArea = totalPixels * 0.02;
  const minW = scanW * 0.12;
  const minH = scanH * 0.07;

  for (let startIdx = 0; startIdx < totalPixels; startIdx++) {
    if (visited[startIdx]) continue;
    if (data[startIdx * 4 + 3] >= alphaThreshold) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    let count = 0;
    let minX = scanW;
    let maxX = 0;
    let minY = scanH;
    let maxY = 0;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % scanW;
      const y = (idx - x) / scanW;
      count += 1;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0) {
        const n = idx - 1;
        if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (x + 1 < scanW) {
        const n = idx + 1;
        if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - scanW;
        if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y + 1 < scanH) {
        const n = idx + scanW;
        if (!visited[n] && data[n * 4 + 3] < alphaThreshold) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    const isFullCanvas = boxW >= scanW * 0.96 && boxH >= scanH * 0.96;

    if (isFullCanvas || count < minArea || boxW < minW || boxH < minH) {
      continue;
    }

    // Tambah bleed tipis agar foto masuk rapi di balik tepi melengkung & ornamen ilustrasi
    const bleedX = 0.012;
    const bleedY = 0.008;
    const nx = Math.max(0, minX / scanW - bleedX);
    const ny = Math.max(0, minY / scanH - bleedY);
    const nr = Math.min(1, (maxX + 1) / scanW + bleedX);
    const nb = Math.min(1, (maxY + 1) / scanH + bleedY);

    rawBoxes.push({
      x: Number(nx.toFixed(4)),
      y: Number(ny.toFixed(4)),
      width: Number((nr - nx).toFixed(4)),
      height: Number((nb - ny).toFixed(4)),
    });
  }

  const classification = classifyFrameGeometry(rawBoxes);
  const shouldTwin = options?.isTwinStrip ?? classification.isTwinStrip;
  const slots = applyTwinStripPairing(rawBoxes, shouldTwin);

  return {
    slots,
    detectedLayout: classification.layoutType,
    isTwinStrip: shouldTwin,
    hasTransparency: true,
    transparentPixelCount,
    transparentPercent,
    canvasWidth: naturalW,
    canvasHeight: naturalH,
  };
}

/**
 * Helper berbasis elemen HTMLImageElement untuk mengekstrak ImageData terukur
 * lalu menjalankan `detectFrameStructure`.
 */
export function detectTransparentSlotsFromImage(
  img: HTMLImageElement,
  options?: { isTwinStrip?: boolean; alphaThreshold?: number }
): FrameStructureResult {
  const naturalW = img.naturalWidth || img.width || 600;
  const naturalH = img.naturalHeight || img.height || 1800;

  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const scanW = Math.max(32, Math.round(naturalW * scale));
  const scanH = Math.max(32, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = scanW;
  canvas.height = scanH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return {
      slots: [],
      detectedLayout: null,
      isTwinStrip: false,
      hasTransparency: false,
      transparentPixelCount: 0,
      transparentPercent: 0,
      canvasWidth: naturalW,
      canvasHeight: naturalH,
    };
  }

  ctx.clearRect(0, 0, scanW, scanH);
  ctx.drawImage(img, 0, 0, scanW, scanH);
  const imageData = ctx.getImageData(0, 0, scanW, scanH);

  return detectFrameStructure(imageData, {
    ...options,
    naturalWidth: naturalW,
    naturalHeight: naturalH,
  });
}

/** Slot cadangan standar sesuai layout bila admin ingin mengatur slot secara manual. */
export function buildDefaultSlotsForLayout(
  layoutType: PhotoboothFrameLayoutType,
  isTwinStrip = false
): FrameSlot[] {
  if (layoutType === 'single_1') {
    return [{ x: 0.08, y: 0.07, width: 0.84, height: 0.76 }];
  }
  if (layoutType === 'strip_3') {
    return [
      { x: 0.08, y: 0.04, width: 0.84, height: 0.24 },
      { x: 0.08, y: 0.31, width: 0.84, height: 0.24 },
      { x: 0.08, y: 0.58, width: 0.84, height: 0.24 },
    ];
  }
  if (layoutType === 'strip_4') {
    return [
      { x: 0.08, y: 0.04, width: 0.84, height: 0.19 },
      { x: 0.08, y: 0.25, width: 0.84, height: 0.19 },
      { x: 0.08, y: 0.46, width: 0.84, height: 0.19 },
      { x: 0.08, y: 0.67, width: 0.84, height: 0.19 },
    ];
  }
  if (layoutType === 'twin_strip' || isTwinStrip) {
    return [
      { x: 0.05, y: 0.04, width: 0.41, height: 0.24 },
      { x: 0.05, y: 0.31, width: 0.41, height: 0.24 },
      { x: 0.05, y: 0.58, width: 0.41, height: 0.24 },
      { x: 0.54, y: 0.04, width: 0.41, height: 0.24, duplicateOf: 0 },
      { x: 0.54, y: 0.31, width: 0.41, height: 0.24, duplicateOf: 1 },
      { x: 0.54, y: 0.58, width: 0.41, height: 0.24, duplicateOf: 2 },
    ];
  }
  // grid_2x2
  return [
    { x: 0.06, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.06, y: 0.47, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.47, width: 0.41, height: 0.37 },
  ];
}
