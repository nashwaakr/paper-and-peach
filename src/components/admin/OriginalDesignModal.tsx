'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  ACCENT_COLOR_PRESETS,
  type OriginalDesign,
  type OriginalDesignCategory,
} from '@/types/originalDesign';
import type { ProductFinish, ProductShape } from '@/types/product';

interface OriginalDesignModalProps {
  open: boolean;
  editing: OriginalDesign | null;
  onClose: () => void;
  onSaved: (design: OriginalDesign, isEdit: boolean) => void;
}

const PIN_SHAPES: { value: ProductShape; label: string }[] = [
  { value: 'round', label: 'Bulat' },
  { value: 'square', label: 'Kotak' },
  { value: 'heart', label: 'Hati' },
];

const STICKER_SHAPES: { value: ProductShape; label: string }[] = [
  { value: 'die-cut', label: 'Die-Cut' },
  { value: 'sheet', label: 'A5 Sheet' },
];

const SIZES = ['25mm', '32mm', '44mm', '58mm', 'A5'];
const FINISHES: { value: ProductFinish; label: string }[] = [
  { value: 'glossy', label: 'Glossy' },
  { value: 'matte', label: 'Matte' },
  { value: 'holographic', label: 'Holographic' },
];

const selectClass =
  'w-full px-3.5 min-h-[44px] rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--ink)]';

export function OriginalDesignModal({
  open,
  editing,
  onClose,
  onSaved,
}: OriginalDesignModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(editing?.title ?? '');
  const [category, setCategory] = useState<OriginalDesignCategory>(editing?.category ?? 'pins');
  const [shape, setShape] = useState<ProductShape>(editing?.shape ?? 'round');
  const [sizeLabel, setSizeLabel] = useState(editing?.sizeLabel ?? '32mm');
  const [finish, setFinish] = useState<ProductFinish>(editing?.finish ?? 'glossy');
  const [price, setPrice] = useState(editing ? String(editing.price) : '12000');
  const [stock, setStock] = useState(editing ? String(editing.stock) : '25');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [accentColor, setAccentColor] = useState(editing?.accentColor ?? ACCENT_COLOR_PRESETS[0].hex);
  const [isPublished, setIsPublished] = useState(editing?.isPublished ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(editing?.imageUrl ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const shapeChoices = category === 'stickers' ? STICKER_SHAPES : PIN_SHAPES;
  const activeShape = shapeChoices.some((s) => s.value === shape)
    ? shape
    : shapeChoices[0].value;

  const handleFileChange = (picked: File | null) => {
    setError('');
    if (!picked) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(picked.type)) {
      setError('Format file harus PNG, JPG, WEBP, atau SVG.');
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      setError('Ukuran gambar maksimal 10 MB.');
      return;
    }
    setFile(picked);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(String(reader.result ?? ''));
    reader.readAsDataURL(picked);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 2) {
      setError('Masukkan nama desain minimal 2 karakter.');
      return;
    }
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError('Masukkan harga yang valid.');
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setError('Stok minimal 0.');
      return;
    }
    if (!editing && !file) {
      setError('Unggah gambar desain terlebih dahulu (PNG, JPG, WEBP, atau SVG).');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('shape', activeShape);
      formData.append('sizeLabel', sizeLabel);
      formData.append('finish', finish);
      formData.append('price', String(Math.round(parsedPrice)));
      formData.append('stock', String(Math.round(parsedStock)));
      formData.append('description', description.trim());
      formData.append('accentColor', accentColor);
      formData.append('isPublished', String(isPublished));
      if (file) formData.append('image', file);

      const endpoint = editing
        ? `/api/original-designs/${encodeURIComponent(editing.id)}`
        : '/api/original-designs';

      const res = await fetch(endpoint, {
        method: editing ? 'PATCH' : 'POST',
        body: formData,
      });

      const data = (await res.json()) as { design?: OriginalDesign; error?: string };
      if (!res.ok || !data.design) {
        setError(data.error ?? 'Gagal menyimpan desain orisinal.');
        return;
      }

      onSaved(data.design, Boolean(editing));
      onClose();
    } catch {
      setError('Tidak dapat terhubung ke server saat menyimpan desain.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? 'Edit Desain Orisinal' : 'Unggah Desain Orisinal'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-6 md:p-7"
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-[var(--line)]">
          <div>
            <h2 className="font-heading font-semibold text-2xl tracking-[-0.04em] text-[var(--ink)]">
              {editing ? 'Edit Desain Orisinal' : 'Unggah Desain Orisinal Brand'}
            </h2>
            <p className="text-xs text-[var(--mute)] mt-1">
              Gambar diunggah ke Supabase Storage (brand-designs) dan langsung tersinkron ke halaman User.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-11 h-11 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          {/* Image Upload & Instant Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div
              style={{ backgroundColor: accentColor }}
              className="sm:col-span-4 aspect-square rounded-[16px] border border-[var(--line)] flex items-center justify-center p-4 overflow-hidden"
            >
              {previewUrl ? (
                <div
                  className={`w-full h-full bg-white p-1.5 shadow-[var(--shadow-sticker)] overflow-hidden ${
                    activeShape === 'round' ? 'rounded-full' : 'rounded-[14px]'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau desain"
                    width={220}
                    height={220}
                    className={`w-full h-full object-cover ${
                      activeShape === 'round' ? 'rounded-full' : 'rounded-[10px]'
                    }`}
                  />
                </div>
              ) : (
                <span className="text-xs font-medium text-[var(--ink)] bg-white/85 px-3 py-1.5 rounded-full">
                  Pratinjau 3D
                </span>
              )}
            </div>

            <div className="sm:col-span-8 flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[112px] rounded-[16px] border border-dashed border-[var(--ink)]/35 bg-[var(--paper)] hover:border-[var(--ink)] transition-colors flex flex-col items-center justify-center gap-1.5 px-4 text-center"
              >
                <Upload className="w-5 h-5 text-[var(--ink)]" aria-hidden="true" />
                <span className="text-sm font-medium text-[var(--ink)]">
                  {file ? file.name : editing ? 'Ganti file gambar (opsional)' : 'Pilih file gambar desain'}
                </span>
                <span className="text-xs text-[var(--mute)]">
                  PNG, JPG, WEBP, atau SVG · Maksimal 10 MB
                </span>
              </button>
            </div>
          </div>

          <Input
            label="Nama Desain / Produk"
            placeholder="Contoh: Pin Edisi Kucing Kopi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="design-category" className="text-xs font-medium text-[var(--ink)]">
                Kategori
              </label>
              <select
                id="design-category"
                value={category}
                onChange={(e) => {
                  const next = e.target.value as OriginalDesignCategory;
                  setCategory(next);
                  setShape(next === 'stickers' ? 'die-cut' : 'round');
                }}
                className={selectClass}
              >
                <option value="pins">Button Pin</option>
                <option value="stickers">Stiker</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="design-shape" className="text-xs font-medium text-[var(--ink)]">
                Bentuk Mockup 3D
              </label>
              <select
                id="design-shape"
                value={activeShape}
                onChange={(e) => setShape(e.target.value as ProductShape)}
                className={selectClass}
              >
                {shapeChoices.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="design-finish" className="text-xs font-medium text-[var(--ink)]">
                Laminasi
              </label>
              <select
                id="design-finish"
                value={finish}
                onChange={(e) => setFinish(e.target.value as ProductFinish)}
                className={selectClass}
              >
                {FINISHES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="design-size" className="text-xs font-medium text-[var(--ink)]">
                Ukuran
              </label>
              <select
                id="design-size"
                value={sizeLabel}
                onChange={(e) => setSizeLabel(e.target.value)}
                className={selectClass}
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Harga (IDR)"
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
              placeholder="12000"
            />

            <Input
              label="Stok (pcs)"
              inputMode="numeric"
              value={stock}
              onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))}
              placeholder="25"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="design-desc" className="text-xs font-medium text-[var(--ink)]">
              Deskripsi Singkat
            </label>
            <textarea
              id="design-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan ilustrasi, bahan, atau kecocokan pemakaian..."
              className="w-full px-4 py-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[var(--ink)]"
            />
          </div>

          {/* Accent Color Swatches (WCAG AA curated) */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[var(--ink)]">
              Warna Latar / Aksen Kartu 3D
            </span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_COLOR_PRESETS.map((preset) => {
                const selected = accentColor.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    aria-label={`Pilih warna ${preset.label}`}
                    aria-pressed={selected}
                    onClick={() => setAccentColor(preset.hex)}
                    className={`inline-flex items-center gap-2 px-3 min-h-[44px] rounded-full border text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                        : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-4 h-4 rounded-full border border-black/20"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Publish Toggle */}
          <label className="flex items-center justify-between gap-4 p-4 rounded-[14px] bg-[var(--paper)] border border-[var(--line)] min-h-[44px]">
            <div>
              <p className="text-sm font-medium text-[var(--ink)]">Publikasikan Sekarang</p>
              <p className="text-xs text-[var(--mute)]">
                Jika aktif, desain langsung tampil di Halaman Utama, Shop, dan Design Studio.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-5 h-5 accent-[var(--ink)]"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-[12px] bg-[#F3DCDC] border border-[#B91C1C]/35 px-4 py-3 text-xs font-medium text-[var(--ink)]"
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting
                ? 'Menyimpan...'
                : editing
                  ? 'Simpan Perubahan'
                  : isPublished
                    ? 'Publikasikan Desain'
                    : 'Simpan sebagai Draft'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
