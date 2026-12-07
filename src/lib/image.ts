/** Utilitas gambar sisi browser. */

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}

/** Perkecil data URL ke sisi terpanjang `max` px (PNG, transparansi aman). */
export async function downscaleDataUrl(src: string, max: number): Promise<string> {
  const img = await loadImage(src);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  if (scale === 1) return src;
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
  // Foto JPEG tetap JPEG (jauh lebih kecil); sisanya PNG supaya transparansi aman.
  return src.startsWith('data:image/jpeg') ? c.toDataURL('image/jpeg', 0.92) : c.toDataURL('image/png');
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];

/**
 * Baca file upload jadi data URL. Foto besar diperkecil (maks 2000 px) supaya
 * editor tidak berat. SVG dibiarkan apa adanya (vektor).
 */
export async function fileToDataUrl(file: File, maxSide = 2000): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  if (file.type === 'image/svg+xml') return raw;
  return downscaleDataUrl(raw, maxSide);
}
