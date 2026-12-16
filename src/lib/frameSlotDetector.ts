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
  hasCanvaPlaceholders: boolean;
  transparentPixelCount: number;
  transparentPercent: number;
  canvasWidth: number;
  canvasHeight: number;
}

export type DetectionResult = FrameStructureResult;

/** Deteksi apakah warna piksel cocok dengan langit biru muda khas placeholder Canva. */
function isCanvaSkyPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 180) return false;
  return b >= 200 && g >= 182 && r >= 115 && r <= 246 && b - r >= 6 && b >= g - 4;
}

/** Deteksi apakah warna piksel cocok dengan bukit hijau cerah khas placeholder Canva. */
function isCanvaHillPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 180) return false;
  return g >= 125 && g <= 235 && r >= 60 && r <= 195 && b >= 12 && b <= 125 && g - b >= 50 && g - r >= 10;
}

/** Deteksi awan putih/terang khas placeholder Canva. */
function isCanvaCloudPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 180) return false;
  return r >= 225 && g >= 228 && b >= 230 && Math.abs(r - g) <= 22 && Math.abs(b - g) <= 22;
}

function isCanvaSkyOrHillPixel(r: number, g: number, b: number, a: number): boolean {
  return isCanvaSkyPixel(r, g, b, a) || isCanvaHillPixel(r, g, b, a);
}

function isCanvaPlaceholderPixel(r: number, g: number, b: number, a: number): boolean {
  return isCanvaSkyPixel(r, g, b, a) || isCanvaHillPixel(r, g, b, a) || isCanvaCloudPixel(r, g, b, a);
}

/**
 * Memeriksa apakah gambar masih mengandung placeholder bingkai Canva (kombinasi langit biru + bukit hijau).
 */
export function detectCanvaPlaceholderPresence(imageData: PixelBufferLike): boolean {
  const { data, width, height } = imageData;
  const total = width * height;
  if (total === 0) return false;
  let skyCount = 0;
  let hillCount = 0;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = data[o + 3];
    if (isCanvaSkyPixel(r, g, b, a)) skyCount += 1;
    else if (isCanvaHillPixel(r, g, b, a)) hillCount += 1;
  }

  return skyCount > total * 0.015 && hillCount > total * 0.008;
}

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
    return [...clean].sort((a, b) => {
      const cyA = a.y + a.height / 2;
      const cyB = b.y + b.height / 2;
      if (Math.abs(cyA - cyB) > 0.08) return cyA - cyB;
      return a.x - b.x;
    });
  }

  const leftCol = clean
    .filter((s) => s.x + s.width / 2 < 0.5)
    .sort((a, b) => a.y - b.y);
  const rightCol = clean
    .filter((s) => s.x + s.width / 2 >= 0.5)
    .sort((a, b) => a.y - b.y);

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

  if ((n === 6 || n === 8) && hasTwoSymmetricCols) {
    return { layoutType: 'twin_strip', isTwinStrip: true };
  }
  if (n === 4 && hasTwoSymmetricCols && rowCount === 2) {
    return { layoutType: 'grid_2x2', isTwinStrip: false };
  }
  if (n === 4 && !hasTwoSymmetricCols) {
    return { layoutType: 'strip_4', isTwinStrip: false };
  }
  if (n === 3 && !hasTwoSymmetricCols) {
    return { layoutType: 'strip_3', isTwinStrip: false };
  }
  if (n >= 6 && n % 2 === 0 && hasTwoSymmetricCols) {
    return { layoutType: 'twin_strip', isTwinStrip: true };
  }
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
 * menyaring noise < 2% luas kanvas, mendeteksi status transparansi + Canva placeholder,
 * serta otomatis mengklasifikasikan tipe layout & mode Twin Strip.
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
  const hasCanvaPlaceholders = detectCanvaPlaceholderPresence(imageData);

  if (transparentPixelCount === 0) {
    return {
      slots: [],
      detectedLayout: null,
      isTwinStrip: false,
      hasTransparency: false,
      hasCanvaPlaceholders,
      transparentPixelCount: 0,
      transparentPercent: 0,
      canvasWidth: naturalW,
      canvasHeight: naturalH,
    };
  }

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const rawBoxes: FrameSlot[] = [];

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
    hasCanvaPlaceholders,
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
      hasCanvaPlaceholders: false,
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

/**
 * Melubangi otomatis seluruh area placeholder Canva (langit biru + awan putih + bukit hijau)
 * menjadi transparan (alpha = 0) pada kanvas resolusi penuh, sehingga frame dari Canva bisa
 * langsung dipakai tanpa perlu edit ulang di Photoshop/Figma.
 *
 * Menggunakan strategi 2-tahap:
 * 1) Flood-fill hanya pada piksel langit biru + bukit hijau agar tidak pernah bocor ke latar putih frame.
 * 2) Hapus semua piksel awan putih yang terkurung di dalam setiap wilayah langit+bukit.
 */
export function punchCanvaPlaceholdersInImageData(imageData: PixelBufferLike): {
  punchedRegions: number;
  punchedPixels: number;
} {
  const { data, width, height } = imageData;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const minRegionArea = total * 0.012;
  let punchedRegions = 0;
  let punchedPixels = 0;

  for (let start = 0; start < total; start++) {
    if (visited[start]) continue;
    const so = start * 4;
    if (!isCanvaSkyOrHillPixel(data[so], data[so + 1], data[so + 2], data[so + 3])) {
      continue;
    }

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;

    let skyHits = 0;
    let hillHits = 0;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    const regionPixels: number[] = [];

    while (head < tail) {
      const idx = queue[head++];
      regionPixels.push(idx);
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const a = data[o + 3];
      if (isCanvaSkyPixel(r, g, b, a)) skyHits += 1;
      if (isCanvaHillPixel(r, g, b, a)) hillHits += 1;

      const x = idx % width;
      const y = (idx - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      if (x > 0) {
        const n = idx - 1;
        if (!visited[n]) {
          const no = n * 4;
          if (isCanvaSkyOrHillPixel(data[no], data[no + 1], data[no + 2], data[no + 3])) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (x + 1 < width) {
        const n = idx + 1;
        if (!visited[n]) {
          const no = n * 4;
          if (isCanvaSkyOrHillPixel(data[no], data[no + 1], data[no + 2], data[no + 3])) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (!visited[n]) {
          const no = n * 4;
          if (isCanvaSkyOrHillPixel(data[no], data[no + 1], data[no + 2], data[no + 3])) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (y + 1 < height) {
        const n = idx + width;
        if (!visited[n]) {
          const no = n * 4;
          if (isCanvaSkyOrHillPixel(data[no], data[no + 1], data[no + 2], data[no + 3])) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    // Validasi bahwa wilayah ini benar-benar placeholder Canva (punya langit + bukit) dan cukup besar
    if (regionPixels.length >= minRegionArea && skyHits > 20 && hillHits > 10) {
      punchedRegions += 1;

      // Tandai piksel langit+bukit dalam bounding box lokal untuk menemukan awan putih yang terkurung
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const localMask = new Uint8Array(bw * bh);
      for (const idx of regionPixels) {
        const x = idx % width;
        const y = (idx - x) / width;
        localMask[(y - minY) * bw + (x - minX)] = 1;
        data[idx * 4 + 3] = 0;
        punchedPixels += 1;
      }

      // Flood-fill dari tepi bounding box pada piksel non-region untuk mencari area LUAR (bukan awan)
      const outside = new Uint8Array(bw * bh);
      const bq = new Int32Array(bw * bh);
      let bHead = 0;
      let bTail = 0;
      const trySeed = (lx: number, ly: number) => {
        const li = ly * bw + lx;
        if (localMask[li] || outside[li]) return;
        outside[li] = 1;
        bq[bTail++] = li;
      };
      for (let lx = 0; lx < bw; lx++) {
        trySeed(lx, 0);
        trySeed(lx, bh - 1);
      }
      for (let ly = 0; ly < bh; ly++) {
        trySeed(0, ly);
        trySeed(bw - 1, ly);
      }
      while (bHead < bTail) {
        const li = bq[bHead++];
        const lx = li % bw;
        const ly = (li - lx) / bw;
        if (lx > 0) trySeed(lx - 1, ly);
        if (lx + 1 < bw) trySeed(lx + 1, ly);
        if (ly > 0) trySeed(lx, ly - 1);
        if (ly + 1 < bh) trySeed(lx, ly + 1);
      }

      // Setiap piksel awan/terang yang terkurung di dalam langit+bukit ikut dilubangi
      for (let ly = 0; ly < bh; ly++) {
        for (let lx = 0; lx < bw; lx++) {
          const li = ly * bw + lx;
          if (localMask[li] || outside[li]) continue;
          const gx = minX + lx;
          const gy = minY + ly;
          const gi = gy * width + gx;
          const go = gi * 4;
          if (isCanvaCloudPixel(data[go], data[go + 1], data[go + 2], data[go + 3])) {
            data[go + 3] = 0;
            punchedPixels += 1;
            regionPixels.push(gi);
          }
        }
      }

      // Feather 1px tepi anti-aliasing di sekeliling lubang agar tidak ada garis tipis biru/hijau
      for (const idx of regionPixels) {
        const x = idx % width;
        const y = (idx - x) / width;
        const ring = [
          x > 0 ? idx - 1 : -1,
          x + 1 < width ? idx + 1 : -1,
          y > 0 ? idx - width : -1,
          y + 1 < height ? idx + width : -1,
        ];
        for (const n of ring) {
          if (n < 0) continue;
          const no = n * 4;
          if (data[no + 3] > 0 && (data[no] + data[no + 1] + data[no + 2]) / 3 > 130) {
            data[no + 3] = 0;
          }
        }
      }
    }
  }

  return { punchedRegions, punchedPixels };
}

/**
 * Magic Wand: klik 1 titik (normX, normY dalam 0..1) pada gambar untuk melubangi area
 * berwarna seragam (atau seluruh area placeholder Canva di dalam bingkai tersebut) menjadi transparan.
 */
export function punchRegionAtPointInImageData(
  imageData: PixelBufferLike,
  normX: number,
  normY: number,
  tolerance = 42
): number {
  const { data, width, height } = imageData;
  const sx = Math.max(0, Math.min(width - 1, Math.round(normX * width)));
  const sy = Math.max(0, Math.min(height - 1, Math.round(normY * height)));
  const startIdx = sy * width + sx;
  const so = startIdx * 4;
  const sr = data[so];
  const sg = data[so + 1];
  const sb = data[so + 2];
  const sa = data[so + 3];

  if (sa < 20) return 0; // Sudah transparan

  const clickedCanva = isCanvaPlaceholderPixel(sr, sg, sb, sa);
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = startIdx;
  visited[startIdx] = 1;

  const erased: number[] = [];

  while (head < tail) {
    const idx = queue[head++];
    erased.push(idx);
    const x = idx % width;
    const y = (idx - x) / width;

    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < width ? idx + 1 : -1,
      y > 0 ? idx - width : -1,
      y + 1 < height ? idx + width : -1,
    ];

    for (const n of neighbors) {
      if (n < 0 || visited[n]) continue;
      const no = n * 4;
      const nr = data[no];
      const ng = data[no + 1];
      const nb = data[no + 2];
      const na = data[no + 3];
      if (na < 20) continue;

      const colorMatch =
        Math.abs(nr - sr) <= tolerance &&
        Math.abs(ng - sg) <= tolerance &&
        Math.abs(nb - sb) <= tolerance;

      if (colorMatch || (clickedCanva && isCanvaPlaceholderPixel(nr, ng, nb, na))) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  for (const idx of erased) {
    data[idx * 4 + 3] = 0;
  }
  return erased.length;
}

/** Mengubah elemen HTMLImageElement menjadi PNG Blob baru setelah melubangi placeholder Canva otomatis. */
export async function autoPunchCanvaFrameImage(img: HTMLImageElement): Promise<{
  blob: Blob;
  punchedRegions: number;
} | null> {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const { punchedRegions } = punchCanvaPlaceholdersInImageData(imageData);
  if (punchedRegions === 0) return null;

  ctx.putImageData(imageData, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, punchedRegions };
}

/** Mengubah elemen HTMLImageElement menjadi PNG Blob baru setelah Magic Wand di titik klik (normX, normY). */
export async function magicWandPunchFrameImage(
  img: HTMLImageElement,
  normX: number,
  normY: number
): Promise<{ blob: Blob; erasedPixels: number } | null> {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const erasedPixels = punchRegionAtPointInImageData(imageData, normX, normY);
  if (erasedPixels === 0) return null;

  ctx.putImageData(imageData, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return { blob, erasedPixels };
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
  return [
    { x: 0.06, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.06, y: 0.47, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.47, width: 0.41, height: 0.37 },
  ];
}
