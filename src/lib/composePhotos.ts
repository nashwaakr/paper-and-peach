import {
  formatIndonesianDateStamp,
  getFrameTheme,
  type FrameThemeId,
  type PhotoLayout,
  type SingleAspect,
} from '@/lib/photoboothConfig';
import type { PhotoboothFrame } from '@/types/photoboothFrame';
import { buildDefaultSlotsForLayout } from '@/lib/frameSlotDetector';

export type { PhotoLayout };

export interface ComposeOptions {
  layout: PhotoLayout;
  singleAspect?: SingleAspect;
  frameTheme?: FrameThemeId;
  caption?: string;
  showDate?: boolean;
  stickerBorder?: boolean;
}

export interface PinCropOptions {
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  frameColor?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const targetRatio = w / h;
  const imgRatio = img.width / img.height;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawCheckerboardBorder(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tileSize: number
) {
  ctx.save();
  for (let y = 0; y < height; y += tileSize) {
    for (let x = 0; x < width; x += tileSize) {
      const isDark = (Math.floor(x / tileSize) + Math.floor(y / tileSize)) % 2 === 0;
      ctx.fillStyle = isDark ? '#141414' : '#F4F1EA';
      ctx.fillRect(x, y, tileSize, tileSize);
    }
  }
  ctx.restore();
}

export async function composePhotos(
  photos: string[],
  layoutOrOptions: PhotoLayout | ComposeOptions
): Promise<HTMLCanvasElement> {
  const options: ComposeOptions =
    typeof layoutOrOptions === 'string'
      ? { layout: layoutOrOptions }
      : layoutOrOptions;

  const {
    layout,
    singleAspect = '3:4',
    frameTheme = 'warm-paper',
    caption = '',
    showDate = true,
    stickerBorder = false,
  } = options;

  const theme = getFrameTheme(frameTheme);
  const imgs = await Promise.all(photos.map(loadImage));

  const cols = layout === 'grid-4' ? 2 : 1;
  const rows = Math.max(1, Math.ceil(imgs.length / cols));

  let cellW = 720;
  let cellH = 960;
  let outerPad = 56;
  let gap = 36;
  let footerH = 156;

  if (layout === 'single') {
    cellW = 900;
    cellH = singleAspect === '1:1' ? 900 : 1200;
    outerPad = 68;
    gap = 0;
    footerH = 180;
  } else if (layout === 'strip-3') {
    cellW = 680;
    cellH = 540;
    outerPad = 52;
    gap = 34;
    footerH = 190;
  } else if (layout === 'strip-4') {
    cellW = 680;
    cellH = 480;
    outerPad = 48;
    gap = 30;
    footerH = 180;
  } else if (layout === 'grid-4') {
    cellW = 540;
    cellH = 540;
    outerPad = 56;
    gap = 32;
    footerH = 172;
  }

  const innerWidth = outerPad * 2 + cols * cellW + (cols - 1) * gap;
  const innerHeight = outerPad * 2 + rows * cellH + (rows - 1) * gap + footerH;
  const stickerPad = stickerBorder ? 34 : 0;

  const canvas = document.createElement('canvas');
  canvas.width = innerWidth + stickerPad * 2;
  canvas.height = innerHeight + stickerPad * 2;
  const ctx = canvas.getContext('2d')!;

  if (stickerBorder) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
  }

  ctx.save();
  ctx.translate(stickerPad, stickerPad);

  // Latar bingkai
  if (frameTheme === 'checkerboard') {
    const tile = 26;
    drawCheckerboardBorder(ctx, innerWidth, innerHeight, tile);
    const inset = tile;
    ctx.fillStyle = theme.bg;
    ctx.fillRect(inset, inset, innerWidth - inset * 2, innerHeight - inset * 2);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(inset, inset, innerWidth - inset * 2, innerHeight - inset * 2);
  } else {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = frameTheme === 'butter-pop' ? 4 : 2;
    ctx.strokeRect(14, 14, innerWidth - 28, innerHeight - 28);
  }

  // Gambar setiap slot pose
  imgs.forEach((img, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = outerPad + col * (cellW + gap);
    const y = outerPad + row * (cellH + gap);

    drawCover(ctx, img, x, y, cellW, cellH);

    // Garis tipis tegas di sekeliling tiap foto
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);
  });

  // Garis pemisah sebelum footer
  const footerTop = outerPad + rows * cellH + (rows - 1) * gap + 34;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(outerPad, footerTop);
  ctx.lineTo(innerWidth - outerPad, footerTop);
  ctx.stroke();

  const cleanCaption = caption.trim().slice(0, 24);
  const dateLabel = showDate ? formatIndonesianDateStamp() : '';

  // Nama brand & teks bawah
  ctx.textBaseline = 'middle';
  const brandY = footerTop + 56;
  ctx.fillStyle = theme.text;
  ctx.font = '700 34px "Inter Tight", Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Paper and Peach', outerPad, brandY);

  if (dateLabel) {
    ctx.fillStyle = theme.subText;
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(dateLabel.toUpperCase(), innerWidth - outerPad, brandY);
  }

  if (cleanCaption) {
    ctx.fillStyle = theme.subText;
    ctx.font = '500 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cleanCaption, outerPad, brandY + 46);
  } else {
    ctx.fillStyle = theme.subText;
    ctx.font = '500 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PHOTOBOOTH STUDIO', outerPad, brandY + 44);
  }

  ctx.restore();
  return canvas;
}

/**
 * Menggabungkan foto user ke dalam koordinat bounding box slot (center-crop cover),
 * lalu menimpakan gambar PNG transparan frame buatan Admin di lapisan paling atas.
 */
export async function composeCustomFramePhotos(
  photos: string[],
  frame: PhotoboothFrame,
  options?: { stickerBorder?: boolean }
): Promise<HTMLCanvasElement> {
  const [frameImg, ...userImgs] = await Promise.all([
    loadImage(frame.frameImageUrl),
    ...photos.map(loadImage),
  ]);

  const rawW = frameImg.naturalWidth || frame.canvasWidth || 600;
  const rawH = frameImg.naturalHeight || frame.canvasHeight || 1800;

  // Jaga resolusi tetap tajam hingga 2200px agar siap cetak namun ringan di browser mobile
  const maxDim = 2200;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const innerW = Math.round(rawW * scale);
  const innerH = Math.round(rawH * scale);
  const stickerPad = options?.stickerBorder ? Math.round(Math.min(innerW, innerH) * 0.04) : 0;

  const canvas = document.createElement('canvas');
  canvas.width = innerW + stickerPad * 2;
  canvas.height = innerH + stickerPad * 2;
  const ctx = canvas.getContext('2d')!;

  if (stickerPad > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(20, 20, 20, 0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
  }

  ctx.save();
  ctx.translate(stickerPad, stickerPad);

  // Latar dasar kertas putih di belakang lubang foto
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, innerW, innerH);

  const slots =
    frame.slots.length > 0
      ? frame.slots
      : buildDefaultSlotsForLayout(frame.layoutType, frame.isTwinStrip);

  // Lapisan 1: Gambar setiap foto user pada koordinat slot (cover crop tanpa distorsi)
  let primaryIdx = 0;
  for (const slot of slots) {
    const sourceIndex = slot.duplicateOf !== undefined ? slot.duplicateOf : primaryIdx++;
    const photoImg = userImgs[Math.min(sourceIndex, Math.max(0, userImgs.length - 1))];
    if (!photoImg) continue;

    const dx = (slot.x <= 1 ? slot.x * innerW : slot.x * scale);
    const dy = (slot.y <= 1 ? slot.y * innerH : slot.y * scale);
    const dw = (slot.width <= 1 ? slot.width * innerW : slot.width * scale);
    const dh = (slot.height <= 1 ? slot.height * innerH : slot.height * scale);

    drawCover(ctx, photoImg, dx, dy, dw, dh);
  }

  // Lapisan 2: Gambar PNG frame transparan buatan admin tepat di lapisan paling atas
  ctx.drawImage(frameImg, 0, 0, innerW, innerH);

  ctx.restore();
  return canvas;
}

/**
 * Merender file PNG resolusi tinggi 1000x1000 (siap cetak pin bundar dengan bleed)
 * sesuai zoom & pergeseran posisi dari preview pin interaktif.
 */
export async function composePinPhoto(
  photoSrc: string,
  options: PinCropOptions = {}
): Promise<HTMLCanvasElement> {
  const { zoom = 1, offsetX = 0, offsetY = 0, frameColor = '#F4F1EA' } = options;
  const img = await loadImage(photoSrc);

  const size = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);

  const imgRatio = img.width / img.height;
  let drawW = size * zoom;
  let drawH = size * zoom;

  if (imgRatio > 1) {
    drawW = drawH * imgRatio;
  } else {
    drawH = drawW / imgRatio;
  }

  const maxShiftX = Math.max(0, (drawW - size) / 2);
  const maxShiftY = Math.max(0, (drawH - size) / 2);
  const dx = (size - drawW) / 2 + (offsetX / 100) * maxShiftX;
  const dy = (size - drawH) / 2 + (offsetY / 100) * maxShiftY;

  ctx.drawImage(img, dx, dy, drawW, drawH);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Gagal merender berkas PNG'))),
      'image/png'
    );
  });
}

function anchorDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type SaveResult = 'saved' | 'downloaded' | 'cancelled';

interface SaveFilePickerWindow extends Window {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export async function saveBlob(blob: Blob, filename: string): Promise<SaveResult> {
  const picker = (window as SaveFilePickerWindow).showSaveFilePicker;
  if (typeof picker === 'function') {
    try {
      const handle = await picker({
        suggestedName: filename,
        types: [{ description: 'Gambar PNG', accept: { 'image/png': ['.png'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return 'saved';
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  anchorDownload(blob, filename);
  return 'downloaded';
}

export function canShareFile(blob: Blob, filename: string): boolean {
  if (typeof navigator === 'undefined' || !navigator.canShare) return false;
  const file = new File([blob], filename, { type: 'image/png' });
  return navigator.canShare({ files: [file] });
}

export async function shareBlob(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: 'image/png' });
  try {
    await navigator.share({ files: [file], title: 'Paper and Peach' });
  } catch (e: unknown) {
    if (!(e instanceof DOMException && e.name === 'AbortError')) throw e;
  }
}
