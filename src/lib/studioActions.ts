import type { Canvas, FabricObject, IText } from 'fabric';
import type { StickerShape } from '@/store/useStudioStore';
import type { ActiveText } from '@/store/useStudioStore';
import { buildDownloadFilename, triggerBlobDownload } from '@/lib/downloadDesign';

/**
 * Semua operasi Fabric.js ada di sini.
 * Fabric di-import secara dinamis supaya tidak ikut dirender di server Next.js.
 */
const loadFabric = () => import('fabric');

// Bentuk hati dalam kotak 100 x 90
export const HEART_PATH =
  'M50 90 C10 60 0 35 0 25 C0 8 12 0 25 0 C37 0 46 7 50 15 C54 7 63 0 75 0 C88 0 100 8 100 25 C100 35 90 60 50 90 Z';

/**
 * Spesifikasi kertas A5 (148 x 210 mm pada skala 4 px/mm = 592 x 840 px)
 * dengan 5 slot stiker seukuran 58 x 58 mm (232 x 232 px) dan jarak potong merata.
 */
export const A5_SHEET = {
  width: 592,
  height: 840,
  margin: 24,
  slotSize: 232,
  slotSizeMm: 58,
  slots: [
    { id: 1, x: 40, y: 40, size: 232, cx: 156, cy: 156 },
    { id: 2, x: 320, y: 40, size: 232, cx: 436, cy: 156 },
    { id: 3, x: 40, y: 304, size: 232, cx: 156, cy: 420 },
    { id: 4, x: 320, y: 304, size: 232, cx: 436, cy: 420 },
    { id: 5, x: 180, y: 568, size: 232, cx: 296, cy: 684 },
  ] as const,
};

export function isA5Canvas(canvas: Canvas) {
  return canvas.getHeight() > canvas.getWidth();
}

function applyImageControls(img: FabricObject) {
  img.set({
    lockUniScaling: true,
    cornerSize: 14,
    touchCornerSize: 32,
    transparentCorners: false,
    cornerColor: '#141414',
    cornerStrokeColor: '#FFFFFF',
    borderColor: '#141414',
    borderScaleFactor: 1.5,
  });
  // Sembunyikan handle sisi tengah agar foto tidak tertarik/gepeng (hanya zoom proporsional)
  img.setControlsVisibility({
    ml: false,
    mr: false,
    mt: false,
    mb: false,
  });
}

/** Bentuk stiker atau lembar A5: apa pun yang digambar hanya terlihat di dalam area ini. */
export async function createClipPath(shape: StickerShape, width: number, height = width) {
  const { Circle, Rect, Path } = await loadFabric();
  const center = {
    left: width / 2,
    top: height / 2,
    originX: 'center' as const,
    originY: 'center' as const,
    absolutePositioned: true,
  };
  if (height !== width) {
    return new Rect({ ...center, width, height });
  }
  if (shape === 'round') {
    return new Circle({ ...center, radius: width / 2 });
  }
  if (shape === 'square') {
    return new Rect({
      ...center,
      width,
      height,
      rx: width * 0.08,
      ry: width * 0.08,
    });
  }
  const s = width / 100;
  return new Path(HEART_PATH, { ...center, scaleX: s, scaleY: s });
}

/** Latar stiker / kertas A5. Selalu menjadi objek pertama (index 0) di canvas. */
export async function addBackground(canvas: Canvas, color: string, width: number, height = width) {
  const { Rect } = await loadFabric();
  const bg = new Rect({
    left: width / 2,
    top: height / 2,
    originX: 'center',
    originY: 'center',
    width,
    height,
    fill: color,
    selectable: false,
    evented: false,
    hoverCursor: 'default',
  });
  canvas.add(bg);
}

export function setBackground(canvas: Canvas, color: string) {
  const bg = canvas.getObjects()[0];
  if (bg) {
    bg.set('fill', color);
    canvas.requestRenderAll();
  }
}

/** Daftar objek gambar buatan user di canvas (latar tidak dihitung). */
export function getUserImages(canvas: Canvas): FabricObject[] {
  return canvas
    .getObjects()
    .slice(1)
    .filter((o) => o.type?.toLowerCase() === 'image');
}

/** Cek slot mana saja (0..4) di lembar A5 yang sudah terisi gambar. */
export function getA5SlotOccupancy(canvas: Canvas): (FabricObject | null)[] {
  const images = getUserImages(canvas);
  const threshold = A5_SHEET.slotSize * 0.58;
  return A5_SHEET.slots.map((slot) => {
    let best: FabricObject | null = null;
    let bestDist = threshold;
    for (const img of images) {
      const center = img.getCenterPoint();
      const d = Math.hypot(center.x - slot.cx, center.y - slot.cy);
      if (d <= bestDist) {
        bestDist = d;
        best = img;
      }
    }
    return best;
  });
}

export function findNextEmptyA5SlotIndex(canvas: Canvas): number {
  const occupied = getA5SlotOccupancy(canvas);
  return occupied.findIndex((o) => o === null);
}

/** Pilih objek stiker yang berada di slot A5 tertentu. */
export function selectA5SlotObject(canvas: Canvas, slotIndex: number): boolean {
  const occupied = getA5SlotOccupancy(canvas);
  const target = occupied[slotIndex];
  if (!target) return false;
  canvas.setActiveObject(target);
  canvas.requestRenderAll();
  return true;
}

/** Upload gambar dari file. Di mode A5 otomatis ditempatkan di slot kosong berikutnya. */
export async function addImageFromUrl(
  canvas: Canvas,
  url: string,
  options?: { slotIndex?: number }
) {
  const { FabricImage } = await loadFabric();
  const img = await FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
  applyImageControls(img);

  if (isA5Canvas(canvas)) {
    const requestedSlot = options?.slotIndex;
    const slotIdx =
      typeof requestedSlot === 'number' &&
      requestedSlot >= 0 &&
      requestedSlot < A5_SHEET.slots.length
        ? requestedSlot
        : findNextEmptyA5SlotIndex(canvas);

    const maxSlotEdge = A5_SHEET.slotSize * 0.9;
    const scale = Math.min(
      maxSlotEdge / (img.width || 1),
      maxSlotEdge / (img.height || 1),
      1
    );
    img.set({
      scaleX: scale,
      scaleY: scale,
      originX: 'center',
      originY: 'center',
    });

    if (slotIdx >= 0) {
      const slot = A5_SHEET.slots[slotIdx];
      img.set({ left: slot.cx, top: slot.cy });
    } else {
      const extraCount = Math.max(0, getUserImages(canvas).length - A5_SHEET.slots.length);
      const offset = (extraCount % 5) * 18;
      img.set({
        left: canvas.getWidth() / 2 + offset,
        top: canvas.getHeight() / 2 + offset,
      });
    }

    canvas.add(img);
    img.setCoords();
    canvas.setActiveObject(img);
    canvas.requestRenderAll();
    return;
  }

  const scale = Math.min(
    (canvas.getWidth() * 0.7) / (img.width || 1),
    (canvas.getHeight() * 0.7) / (img.height || 1),
    1
  );
  img.set({
    scaleX: scale,
    scaleY: scale,
  });
  canvas.add(img);
  canvas.centerObject(img);
  canvas.setActiveObject(img);
  canvas.requestRenderAll();
}

/** Rapikan hingga 5 gambar di kanvas A5 tepat ke 5 posisi slot stiker. */
export function autoArrangeA5Stickers(canvas: Canvas) {
  if (!isA5Canvas(canvas)) return;
  const images = getUserImages(canvas);
  if (!images.length) return;

  const maxSlotEdge = A5_SHEET.slotSize * 0.9;
  images.slice(0, A5_SHEET.slots.length).forEach((img, idx) => {
    const slot = A5_SHEET.slots[idx];
    const scale = Math.min(
      maxSlotEdge / (img.width || 1),
      maxSlotEdge / (img.height || 1)
    );
    img.set({ scaleX: scale, scaleY: scale, angle: 0 });
    const pt = img.getCenterPoint();
    pt.x = slot.cx;
    pt.y = slot.cy;
    img.setPositionByOrigin(pt, 'center', 'center');
    img.setCoords();
  });
  canvas.requestRenderAll();
}

/** Duplikat objek terpilih. Di mode A5 otomatis masuk ke slot kosong berikutnya. */
export async function duplicateSelected(canvas: Canvas) {
  const active = canvas.getActiveObject();
  if (!active) return;

  const clone = await active.clone();
  if (clone.type?.toLowerCase() === 'image') {
    applyImageControls(clone);
  }

  if (isA5Canvas(canvas)) {
    const nextSlot = findNextEmptyA5SlotIndex(canvas);
    if (nextSlot >= 0) {
      const slot = A5_SHEET.slots[nextSlot];
      const pt = clone.getCenterPoint();
      pt.x = slot.cx;
      pt.y = slot.cy;
      clone.setPositionByOrigin(pt, 'center', 'center');
    } else {
      clone.set({
        left: Math.min(canvas.getWidth() - 40, (clone.left ?? 0) + 24),
        top: Math.min(canvas.getHeight() - 40, (clone.top ?? 0) + 24),
      });
    }
  } else {
    clone.set({
      left: (clone.left ?? 0) + 20,
      top: (clone.top ?? 0) + 20,
    });
  }

  canvas.add(clone);
  clone.setCoords();
  canvas.setActiveObject(clone);
  canvas.requestRenderAll();
}

/** Jumlah objek buatan pengguna di canvas (latar tidak dihitung). */
export function countDesignObjects(canvas: Canvas) {
  return Math.max(0, canvas.getObjects().length - 1);
}

/** Jumlah gambar buatan pengguna di canvas. */
export function countImageObjects(canvas: Canvas) {
  return getUserImages(canvas).length;
}

/** Pas-kan gambar terpilih ke area stiker (atau slot terdekat di lembar A5). */
export function fitSelectedImage(canvas: Canvas, mode: 'fit' | 'fill') {
  const obj = canvas.getActiveObject();
  if (!obj || obj.type?.toLowerCase() !== 'image') return;
  const w = obj.width || 1;
  const h = obj.height || 1;
  const pick = mode === 'fit' ? Math.min : Math.max;

  if (isA5Canvas(canvas)) {
    const center = obj.getCenterPoint();
    let nearest: (typeof A5_SHEET.slots)[number] = A5_SHEET.slots[0];
    let nearestDist = Infinity;
    for (const slot of A5_SHEET.slots) {
      const d = Math.hypot(center.x - slot.cx, center.y - slot.cy);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = slot;
      }
    }
    const targetBox = mode === 'fit' ? nearest.size * 0.92 : nearest.size;
    const scale = pick(targetBox / w, targetBox / h);
    obj.set({ scaleX: scale, scaleY: scale, angle: 0 });
    const pt = obj.getCenterPoint();
    pt.x = nearest.cx;
    pt.y = nearest.cy;
    obj.setPositionByOrigin(pt, 'center', 'center');
    obj.setCoords();
    canvas.requestRenderAll();
    return;
  }

  const scale = pick(canvas.getWidth() / w, canvas.getHeight() / h);
  obj.set({ scaleX: scale, scaleY: scale, angle: 0 });
  canvas.centerObject(obj);
  obj.setCoords();
  canvas.requestRenderAll();
}

/** Hasil desain sebagai data URL PNG (area di luar bentuk stiker transparan). */
export function exportDataUrl(canvas: Canvas, multiplier = 1) {
  canvas.discardActiveObject();
  canvas.requestRenderAll();
  return canvas.toDataURL({ format: 'png', multiplier, quality: 1 });
}

export async function addText(
  canvas: Canvas,
  opts: { text: string; color: string; fontFamily: string; fontSize: number }
) {
  const { IText } = await loadFabric();
  const t = new IText(opts.text.trim() || 'Your text', {
    left: canvas.getWidth() / 2,
    top: canvas.getHeight() / 2,
    originX: 'center',
    originY: 'center',
    fill: opts.color,
    fontFamily: opts.fontFamily,
    fontSize: opts.fontSize,
    fontWeight: 'bold',
  });
  canvas.add(t);
  canvas.setActiveObject(t);
  canvas.requestRenderAll();
}

export type ElementKind = 'circle' | 'square' | 'triangle' | 'heart' | 'star';

export async function addShape(canvas: Canvas, kind: ElementKind, color: string) {
  const f = await loadFabric();
  const base = {
    fill: color,
    originX: 'center' as const,
    originY: 'center' as const,
    left: canvas.getWidth() / 2,
    top: canvas.getHeight() / 2,
  };
  let obj: FabricObject;
  switch (kind) {
    case 'circle':
      obj = new f.Circle({ ...base, radius: 60 });
      break;
    case 'square':
      obj = new f.Rect({ ...base, width: 120, height: 120, rx: 12, ry: 12 });
      break;
    case 'triangle':
      obj = new f.Triangle({ ...base, width: 130, height: 115 });
      break;
    case 'heart':
      obj = new f.Path(HEART_PATH, { ...base, scaleX: 1.4, scaleY: 1.4 });
      break;
    case 'star': {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 === 0 ? 62 : 26;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        return { x: r * Math.cos(a), y: r * Math.sin(a) };
      });
      obj = new f.Polygon(pts, base);
      break;
    }
  }
  canvas.add(obj);
  canvas.setActiveObject(obj);
  canvas.requestRenderAll();
}

/** Ganti warna objek terpilih (teks, bentuk, atau coretan). Gambar tidak diubah. */
export function applyColorToSelection(canvas: Canvas, color: string) {
  canvas.getActiveObjects().forEach((o) => {
    if (o.type?.toLowerCase() === 'image') return;
    if (o.fill) o.set('fill', color);
    else o.set('stroke', color); // coretan bebas hanya punya stroke
  });
  canvas.requestRenderAll();
}

export function applyTextStyle(
  canvas: Canvas,
  props: { fontFamily?: string; fontSize?: number }
) {
  canvas.getActiveObjects().forEach((o) => {
    if (o.type?.toLowerCase() === 'itext') o.set(props);
  });
  canvas.requestRenderAll();
}

/** Aktifkan / matikan mode coret-coret. */
export async function setDrawingMode(canvas: Canvas, on: boolean, color: string, width: number) {
  const { PencilBrush } = await loadFabric();
  if (on) {
    const brush =
      canvas.freeDrawingBrush instanceof PencilBrush
        ? canvas.freeDrawingBrush
        : new PencilBrush(canvas);
    brush.color = color;
    brush.width = width;
    brush.strokeLineCap = 'round';
    brush.strokeLineJoin = 'round';
    canvas.freeDrawingBrush = brush;
    canvas.discardActiveObject();
  }
  canvas.isDrawingMode = on;
  canvas.requestRenderAll();
}

export function deleteSelected(canvas: Canvas) {
  const active = canvas.getActiveObjects();
  if (!active.length) return;
  active.forEach((o) => canvas.remove(o));
  canvas.discardActiveObject();
  canvas.requestRenderAll();
}

/** Hapus objek paling atas (latar tidak ikut terhapus). */
export function undoLast(canvas: Canvas) {
  const objs = canvas.getObjects();
  if (objs.length <= 1) return;
  canvas.remove(objs[objs.length - 1]);
  canvas.discardActiveObject();
  canvas.requestRenderAll();
}

/** Unduh PNG. Area di luar bentuk stiker transparan. */
export function exportPng(canvas: Canvas, name = 'paper-and-peach-sticker') {
  canvas.discardActiveObject();
  canvas.requestRenderAll();
  const filename = buildDownloadFilename(name, 'data:image/png;base64,');
  const el = canvas.toCanvasElement(2);
  el.toBlob((blob) => {
    if (blob) {
      triggerBlobDownload(blob, filename);
      return;
    }
    const url = canvas.toDataURL({ format: 'png', multiplier: 2, quality: 1 });
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, 'image/png');
}

/** Baca data teks yang sedang dipilih di canvas (null jika yang dipilih bukan teks). */
export function readActiveText(canvas: Canvas): ActiveText | null {
  const obj = canvas.getActiveObject();
  if (!obj || obj.type?.toLowerCase() !== 'itext') return null;
  const t = obj as IText;
  return {
    text: t.text ?? '',
    fontFamily: t.fontFamily ?? 'Georgia',
    fontSize: Math.round(t.fontSize ?? 56),
    fill: typeof t.fill === 'string' ? t.fill : '#3B2A20',
  };
}

/** Ganti isi teks yang sedang dipilih. */
export function setActiveTextContent(canvas: Canvas, text: string) {
  const obj = canvas.getActiveObject();
  if (!obj || obj.type?.toLowerCase() !== 'itext') return;
  (obj as IText).set('text', text);
  canvas.requestRenderAll();
}