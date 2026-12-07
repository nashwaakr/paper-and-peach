import type { FrameSlot, PhotoboothFrameLayoutType } from '@/types/photoboothFrame';

export interface DetectionResult {
  slots: FrameSlot[];
  canvasWidth: number;
  canvasHeight: number;
  autoDetectedTwin: boolean;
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
    // Urutkan dalam urutan baca alami (baris demi baris, kiri ke kanan)
    const sorted = [...clean].sort((a, b) => {
      const cyA = a.y + a.height / 2;
      const cyB = b.y + b.height / 2;
      if (Math.abs(cyA - cyB) > 0.08) return cyA - cyB;
      return a.x - b.x;
    });
    return sorted;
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

/**
 * Memindai piksel transparan (alpha < 20) pada gambar PNG frame menggunakan
 * Connected-Component BFS untuk menemukan bounding box tiap lubang foto secara otomatis.
 */
export function detectTransparentSlotsFromImage(
  img: HTMLImageElement,
  options?: { isTwinStrip?: boolean; alphaThreshold?: number }
): DetectionResult {
  const naturalW = img.naturalWidth || img.width || 600;
  const naturalH = img.naturalHeight || img.height || 1800;
  const alphaThreshold = options?.alphaThreshold ?? 20;

  // Skalakan sementara untuk pemindaian cepat (<20ms) sambil menjaga presisi ~0.3%
  const maxDim = 360;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  const scanW = Math.max(32, Math.round(naturalW * scale));
  const scanH = Math.max(32, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = scanW;
  canvas.height = scanH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return { slots: [], canvasWidth: naturalW, canvasHeight: naturalH, autoDetectedTwin: false };
  }

  ctx.clearRect(0, 0, scanW, scanH);
  ctx.drawImage(img, 0, 0, scanW, scanH);
  const { data } = ctx.getImageData(0, 0, scanW, scanH);

  const totalPixels = scanW * scanH;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);

  const rawBoxes: FrameSlot[] = [];
  const minArea = totalPixels * 0.035; // Abaikan lubang kecil dekoratif di bawah ~3.5% luas kanvas
  const minW = scanW * 0.14;
  const minH = scanH * 0.08;

  for (let startIdx = 0; startIdx < totalPixels; startIdx++) {
    if (visited[startIdx]) continue;
    const alpha = data[startIdx * 4 + 3];
    if (alpha >= alphaThreshold) continue;

    // BFS 4-arah untuk mengelompokkan satu area lubang transparan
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
      count++;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      // 4 tetangga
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

    // Tolak area terlalu kecil atau seluruh latar belakang kosong
    const isFullCanvas = boxW >= scanW * 0.96 && boxH >= scanH * 0.96;
    if (isFullCanvas || count < minArea || boxW < minW || boxH < minH) {
      continue;
    }

    // Tambah bleed tipis 1.2% agar foto masuk rapi di balik garis ilustrasi frame tanpa celah putih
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

  // Deteksi otomatis apakah frame membentuk 2 kolom kembar (6 atau 8 kotak sejajar kiri-kanan)
  const leftCount = rawBoxes.filter((b) => b.x + b.width / 2 < 0.5).length;
  const rightCount = rawBoxes.filter((b) => b.x + b.width / 2 >= 0.5).length;
  const autoDetectedTwin =
    rawBoxes.length >= 6 &&
    rawBoxes.length % 2 === 0 &&
    leftCount === rightCount;

  const shouldTwin = options?.isTwinStrip ?? autoDetectedTwin;
  const slots = applyTwinStripPairing(rawBoxes, shouldTwin);

  return {
    slots,
    canvasWidth: naturalW,
    canvasHeight: naturalH,
    autoDetectedTwin,
  };
}

/** Slot cadangan standar sesuai layout bila PNG belum memiliki lubang transparan. */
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
    const base: FrameSlot[] = [
      { x: 0.05, y: 0.04, width: 0.41, height: 0.24 },
      { x: 0.05, y: 0.31, width: 0.41, height: 0.24 },
      { x: 0.05, y: 0.58, width: 0.41, height: 0.24 },
      { x: 0.54, y: 0.04, width: 0.41, height: 0.24, duplicateOf: 0 },
      { x: 0.54, y: 0.31, width: 0.41, height: 0.24, duplicateOf: 1 },
      { x: 0.54, y: 0.58, width: 0.41, height: 0.24, duplicateOf: 2 },
    ];
    return base;
  }
  // grid_2x2
  return [
    { x: 0.06, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.06, width: 0.41, height: 0.37 },
    { x: 0.06, y: 0.47, width: 0.41, height: 0.37 },
    { x: 0.53, y: 0.47, width: 0.41, height: 0.37 },
  ];
}
