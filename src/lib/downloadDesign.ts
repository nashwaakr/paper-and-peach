/** Menentukan ekstensi file gambar dari URL atau data URL (default: png). */
export function inferImageExtension(url?: string | null): string {
  if (!url) return 'png';
  if (url.startsWith('data:image/')) {
    const match = /^data:image\/([a-zA-Z0-9+.-]+);/i.exec(url);
    const sub = match?.[1]?.toLowerCase();
    if (sub === 'jpeg' || sub === 'jpg') return 'jpg';
    if (sub === 'webp') return 'webp';
    if (sub === 'svg+xml') return 'svg';
    return 'png';
  }
  const cleanPath = url.split('?')[0].split('#')[0].toLowerCase();
  if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) return 'jpg';
  if (cleanPath.endsWith('.webp')) return 'webp';
  if (cleanPath.endsWith('.svg')) return 'svg';
  return 'png';
}

/** Membuat nama file unduhan yang bersih dan selalu memiliki ekstensi gambar (mis. .png). */
export function buildDownloadFilename(baseName: string, url?: string | null): string {
  const ext = inferImageExtension(url);
  const stripped = baseName.replace(/\.(png|jpe?g|webp|svg)$/i, '');
  const safe = stripped
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'paper-and-peach-design';
  return `${safe}.${ext}`;
}

/**
 * Menyusun URL unduhan yang aman untuk Supabase Storage maupun URL biasa.
 * Supabase Storage membaca nilai query `?download=<namafile>` sebagai header
 * `Content-Disposition: attachment; filename="<namafile>"`.
 */
export function buildDesignDownloadUrl(url: string, filename: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  if (url.includes('/storage/v1/object/')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}download=${encodeURIComponent(filename)}`;
  }
  return url;
}

/** Memicu unduhan Blob di browser dengan nama file berekstensi yang pasti benar. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

/**
 * Mengunduh gambar desain (dari Supabase URL maupun data URL) dengan nama file + ekstensi .png pasti.
 * Jika fetch CORS tidak tersedia, fallback ke URL `?download=<filename>` dari Supabase.
 */
export async function downloadDesignImage(url: string, filename: string): Promise<void> {
  if (!url) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP error');
    const blob = await res.blob();
    const typedBlob =
      blob.type && blob.type.startsWith('image/')
        ? blob
        : new Blob([blob], { type: 'image/png' });
    triggerBlobDownload(typedBlob, filename);
  } catch {
    const fallbackUrl = buildDesignDownloadUrl(url, filename);
    const a = document.createElement('a');
    a.href = fallbackUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}
