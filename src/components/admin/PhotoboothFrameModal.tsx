'use client';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  RefreshCw,
  Scan,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  FRAME_LAYOUT_SPECS,
  getFrameLayoutSpec,
  type FrameSlot,
  type PhotoboothFrame,
  type PhotoboothFrameLayoutType,
} from '@/types/photoboothFrame';
import {
  applyTwinStripPairing,
  buildDefaultSlotsForLayout,
  detectTransparentSlotsFromImage,
} from '@/lib/frameSlotDetector';

interface PhotoboothFrameModalProps {
  open: boolean;
  editing: PhotoboothFrame | null;
  onClose: () => void;
  onSaved: (frame: PhotoboothFrame, isEdit: boolean) => void;
}

const SLOT_DEMO_GRADIENTS = [
  'linear-gradient(155deg, #EAE3D6 0%, #CFC5B4 100%)',
  'linear-gradient(155deg, #E2E7DF 0%, #C2CEC0 100%)',
  'linear-gradient(155deg, #EDE0D9 0%, #D4BEB3 100%)',
  'linear-gradient(155deg, #E2E0EC 0%, #C5C0D6 100%)',
  'linear-gradient(155deg, #EDE8D2 0%, #D4CCA8 100%)',
  'linear-gradient(155deg, #DDE6EA 0%, #B8CBD4 100%)',
];

const OPAQUE_PNG_WARNING =
  'File PNG ini tidak memiliki area transparan (0% transparan). Pastikan gambar placeholder di dalam bingkai sudah dihapus dan aktifkan opsi Transparent Background saat menyimpan PNG.';

function getSlotDisplayPoseNumber(slots: FrameSlot[], idx: number): { num: number; isDup: boolean } {
  const slot = slots[idx];
  if (slot.duplicateOf !== undefined) {
    return { num: slot.duplicateOf + 1, isDup: true };
  }
  let primaryIdx = 0;
  for (let i = 0; i <= idx; i++) {
    if (slots[i].duplicateOf === undefined) primaryIdx += 1;
  }
  return { num: primaryIdx, isDup: false };
}

export function PhotoboothFrameModal({
  open,
  editing,
  onClose,
  onSaved,
}: PhotoboothFrameModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [name, setName] = useState(editing?.name ?? '');
  const [layoutType, setLayoutType] = useState<PhotoboothFrameLayoutType>(
    editing?.layoutType ?? 'strip_4'
  );
  const [isTwinStrip, setIsTwinStrip] = useState<boolean>(editing?.isTwinStrip ?? false);
  const [isActive, setIsActive] = useState<boolean>(editing?.isActive ?? true);
  const [canvasWidth, setCanvasWidth] = useState<number>(editing?.canvasWidth ?? 600);
  const [canvasHeight, setCanvasHeight] = useState<number>(editing?.canvasHeight ?? 1800);
  const [slots, setSlots] = useState<FrameSlot[]>(editing?.slots ?? []);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [showSlotGuides, setShowSlotGuides] = useState<boolean>(true);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(editing?.frameImageUrl ?? '');
  const [detectStatus, setDetectStatus] = useState<string>('');
  const [transparencyWarning, setTransparencyWarning] = useState<string>('');
  const [isOpaqueImage, setIsOpaqueImage] = useState<boolean>(false);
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

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!open) return null;

  const spec = getFrameLayoutSpec(layoutType);
  const safeSelectedIdx = Math.min(selectedSlotIdx, Math.max(0, slots.length - 1));
  const selectedSlot = slots[safeSelectedIdx] ?? null;

  const runDetectionOnImage = (img: HTMLImageElement, preserveManualTwin = false) => {
    const result = detectTransparentSlotsFromImage(img, {
      isTwinStrip: preserveManualTwin ? isTwinStrip : undefined,
      alphaThreshold: 40,
    });

    setCanvasWidth(result.canvasWidth);
    setCanvasHeight(result.canvasHeight);

    // Kasus 1: File PNG 100% solid (0 piksel transparan)
    if (!result.hasTransparency) {
      setIsOpaqueImage(true);
      setTransparencyWarning(OPAQUE_PNG_WARNING);
      setDetectStatus('');
      setSlots([]);
      setSelectedSlotIdx(0);
      return;
    }

    setIsOpaqueImage(false);
    setTransparencyWarning('');

    // Kasus 2: Lubang foto transparan berhasil terdeteksi -> auto-klasifikasi layout & Twin Strip
    if (result.slots.length > 0) {
      setSlots(result.slots);
      setSelectedSlotIdx(0);

      let nextLayout = layoutType;
      if (result.detectedLayout) {
        nextLayout = result.detectedLayout;
        setLayoutType(result.detectedLayout);
      }
      if (!preserveManualTwin) {
        setIsTwinStrip(result.isTwinStrip);
      }

      const detectedSpec = getFrameLayoutSpec(nextLayout);
      const uniqueCount = result.slots.filter((s) => s.duplicateOf === undefined).length;
      setDetectStatus(
        `Terdeteksi otomatis: ${detectedSpec.label} (${result.slots.length} lubang, ${uniqueCount} pose unik) pada kanvas ${result.canvasWidth} x ${result.canvasHeight} px (${result.transparentPercent}% area transparan).`
      );
      return;
    }

    // Kasus 3: Ada piksel transparan (mis. sudut luar), namun belum ada lubang foto >= 2% luas kanvas
    const fallback = buildDefaultSlotsForLayout(layoutType, isTwinStrip);
    setSlots(fallback);
    setSelectedSlotIdx(0);
    setTransparencyWarning(
      `Area transparan terdeteksi (${result.transparentPercent}%), namun belum ditemukan lubang foto utama yang cukup besar (>= 2% kanvas). Pastikan bagian dalam bingkai sudah kosong transparan atau sesuaikan slot manual.`
    );
    setDetectStatus('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    if (picked.type !== 'image/png') {
      setError('Format frame harus PNG transparan (.png).');
      return;
    }
    if (picked.size > 15 * 1024 * 1024) {
      setError('Ukuran file frame maksimal 15 MB.');
      return;
    }

    setError('');
    setFile(picked);
    if (previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    const objUrl = URL.createObjectURL(picked);
    setPreviewUrl(objUrl);

    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      runDetectionOnImage(img, false);
    };
    img.src = objUrl;
  };

  const handleRedetect = () => {
    if (loadedImageRef.current) {
      runDetectionOnImage(loadedImageRef.current, false);
      return;
    }
    if (!previewUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
      runDetectionOnImage(img, false);
    };
    img.onerror = () => {
      setError('Gagal membaca ulang piksel gambar. Unggah ulang file PNG untuk deteksi otomatis.');
    };
    img.src = previewUrl;
  };

  const handleToggleTwinStrip = (nextTwin: boolean) => {
    setIsTwinStrip(nextTwin);
    if (nextTwin && layoutType !== 'twin_strip') {
      setLayoutType('twin_strip');
    } else if (!nextTwin && layoutType === 'twin_strip') {
      setLayoutType(slots.length === 4 ? 'grid_2x2' : 'strip_3');
    }
    setSlots((prev) => applyTwinStripPairing(prev, nextTwin));
  };

  const handleLayoutChange = (nextLayout: PhotoboothFrameLayoutType) => {
    setLayoutType(nextLayout);
    if (nextLayout === 'twin_strip') {
      setIsTwinStrip(true);
      if (!isOpaqueImage) {
        setSlots((prev) =>
          prev.length > 0
            ? applyTwinStripPairing(prev, true)
            : buildDefaultSlotsForLayout('twin_strip', true)
        );
      }
    } else {
      setIsTwinStrip(false);
      if (!isOpaqueImage) {
        setSlots((prev) =>
          prev.length > 0
            ? applyTwinStripPairing(prev, false)
            : buildDefaultSlotsForLayout(nextLayout, false)
        );
      }
    }
  };

  const updateSelectedSlot = (patch: Partial<FrameSlot>) => {
    setSlots((prev) =>
      prev.map((slot, idx) => {
        if (idx !== safeSelectedIdx) return slot;
        const nx = Math.max(0, Math.min(0.95, patch.x ?? slot.x));
        const ny = Math.max(0, Math.min(0.95, patch.y ?? slot.y));
        const nw = Math.max(0.05, Math.min(1 - nx, patch.width ?? slot.width));
        const nh = Math.max(0.05, Math.min(1 - ny, patch.height ?? slot.height));
        return {
          ...slot,
          x: Number(nx.toFixed(4)),
          y: Number(ny.toFixed(4)),
          width: Number(nw.toFixed(4)),
          height: Number(nh.toFixed(4)),
        };
      })
    );
  };

  const handleAddSlot = () => {
    const newSlot: FrameSlot = { x: 0.12, y: 0.12, width: 0.76, height: 0.22 };
    const next = applyTwinStripPairing([...slots, newSlot], isTwinStrip);
    setSlots(next);
    setSelectedSlotIdx(next.length - 1);
  };

  const handleRemoveSelectedSlot = () => {
    if (slots.length <= 1) return;
    const filtered = slots.filter((_, idx) => idx !== safeSelectedIdx);
    const next = applyTwinStripPairing(filtered, isTwinStrip);
    setSlots(next);
    setSelectedSlotIdx(Math.max(0, safeSelectedIdx - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Nama frame minimal 2 karakter.');
      return;
    }
    if (!editing && !file) {
      setError('Pilih file PNG transparan frame terlebih dahulu.');
      return;
    }
    if (isOpaqueImage) {
      setError(OPAQUE_PNG_WARNING);
      return;
    }
    if (slots.length === 0) {
      setError('Minimal harus ada 1 slot foto pada frame.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('layoutType', layoutType);
      formData.append('canvasWidth', String(canvasWidth));
      formData.append('canvasHeight', String(canvasHeight));
      formData.append('isTwinStrip', String(isTwinStrip));
      formData.append('isActive', String(isActive));
      formData.append('slots', JSON.stringify(slots));
      if (file) {
        formData.append('image', file);
      }

      const url = editing ? `/api/photobooth-frames/${editing.id}` : '/api/photobooth-frames';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        body: formData,
      });

      const data = (await res.json()) as { frame?: PhotoboothFrame; error?: string };
      if (!res.ok || !data.frame) {
        setError(data.error ?? 'Gagal menyimpan frame photobooth.');
        return;
      }

      onSaved(data.frame, Boolean(editing));
      onClose();
    } catch {
      setError('Tidak dapat terhubung ke server Supabase.');
    } finally {
      setSubmitting(false);
    }
  };

  const uniquePoses = slots.filter((s) => s.duplicateOf === undefined).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? 'Edit Frame Photobooth' : 'Unggah Frame Photobooth'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92dvh] overflow-y-auto rounded-[24px] bg-[var(--surface)] border border-[var(--line)] p-5 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-[var(--line)]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
              Studio Frame PNG Transparan
            </p>
            <h2 className="font-heading font-bold text-2xl text-[var(--ink)] tracking-[-0.03em]">
              {editing ? 'Edit Frame Photobooth' : 'Unggah Frame Photobooth Baru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal frame"
            className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[#141414]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* KOLOM KIRI: Form Pengaturan & Panduan Ukuran Kanvas */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Panduan Ukuran Kanvas */}
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                Panduan Ukuran Kanvas PNG (Canva / Figma)
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {FRAME_LAYOUT_SPECS.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-[10px] px-2.5 py-2 border ${
                      layoutType === s.id
                        ? 'bg-[#FFE066] border-[#141414] text-[#141414]'
                        : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)]'
                    }`}
                  >
                    <p className="font-semibold">{s.label}</p>
                    <p className="font-mono text-[11px] opacity-85">{s.recommendedSize}</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[var(--mute)] mt-2.5 leading-relaxed">
                Ekspor PNG dengan area lubang foto transparan (hapus placeholder gambar dan centang Transparent Background). Tipe layout &amp; Twin Strip akan terdeteksi otomatis.
              </p>
            </div>

            {/* Unggah File PNG (ditempatkan jelas agar deteksi otomatis langsung mengisi layout) */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                1. File Frame PNG Transparan
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-4 rounded-full bg-[#141414] text-white text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  {previewUrl ? 'Ganti File PNG' : 'Pilih File PNG Transparan'}
                </button>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={handleRedetect}
                    className="min-h-[44px] px-3.5 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
                  >
                    <Scan className="w-4 h-4" aria-hidden="true" />
                    Deteksi Ulang Otomatis
                  </button>
                )}
              </div>

              {transparencyWarning && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 text-xs font-medium text-[#141414] bg-[#F3DCDC] border border-[#141414]/25 rounded-[12px] px-3.5 py-3 leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#141414]" aria-hidden="true" />
                  <span>{transparencyWarning}</span>
                </div>
              )}

              {detectStatus && (
                <p
                  role="status"
                  className="text-xs font-medium text-[#141414] bg-[#DCEEE5] border border-[#141414]/15 rounded-[10px] px-3 py-2 leading-relaxed"
                >
                  {detectStatus}
                </p>
              )}
            </div>

            {/* Nama Frame */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frame-name" className="text-xs font-semibold text-[var(--ink)]">
                2. Nama Frame
              </label>
              <input
                id="frame-name"
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Cherry Ribbon Strip 3 Pose"
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[#141414]"
              />
            </div>

            {/* Tipe Layout (otomatis terisi dari deteksi, tetap bisa diubah manual) */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frame-layout" className="text-xs font-semibold text-[var(--ink)]">
                3. Tipe Layout (Otomatis dari Bentuk PNG)
              </label>
              <select
                id="frame-layout"
                value={layoutType}
                onChange={(e) => handleLayoutChange(e.target.value as PhotoboothFrameLayoutType)}
                className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] focus:outline-none focus:border-[#141414]"
              >
                {FRAME_LAYOUT_SPECS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s.recommendedSize})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--mute)]">{spec.description}</p>
            </div>

            {/* Toggle Duplikasi Foto (Twin Strip) & Status Aktif */}
            <div className="flex flex-col gap-2.5 pt-2 border-t border-[var(--line)]">
              <label className="flex items-center justify-between gap-3 p-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] cursor-pointer min-h-[52px]">
                <span className="flex items-center gap-2.5">
                  <Copy className="w-4 h-4 text-[var(--ink)] shrink-0" aria-hidden="true" />
                  <span>
                    <span className="block text-xs font-semibold text-[var(--ink)]">
                      Duplikasi Foto (Twin Strip)
                    </span>
                    <span className="block text-[11px] text-[var(--mute)]">
                      Foto kolom kiri otomatis terduplikasi ke kolom kanan
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={isTwinStrip}
                  onChange={(e) => handleToggleTwinStrip(e.target.checked)}
                  className="w-5 h-5 accent-[#141414] shrink-0"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] cursor-pointer min-h-[48px]">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Aktifkan langsung di halaman Photobooth User
                </span>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-5 h-5 accent-[#141414] shrink-0"
                />
              </label>
            </div>

            {/* Penyesuaian Manual Kotak Slot Terpilih */}
            {selectedSlot && !isOpaqueImage && (
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Sesuaikan Slot #{safeSelectedIdx + 1} (
                    {getSlotDisplayPoseNumber(slots, safeSelectedIdx).isDup
                      ? `Duplikat Pose ${getSlotDisplayPoseNumber(slots, safeSelectedIdx).num}`
                      : `Pose ${getSlotDisplayPoseNumber(slots, safeSelectedIdx).num}`}
                    )
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAddSlot}
                      className="min-h-[44px] px-3 rounded-full bg-[var(--surface)] border border-[var(--line)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Slot
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveSelectedSlot}
                      disabled={slots.length <= 1}
                      aria-label="Hapus slot terpilih"
                      className="min-h-[44px] min-w-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] hover:border-[#141414] text-[#B91C1C] inline-flex items-center justify-center disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs text-[var(--mute)]">
                  <label className="flex flex-col gap-1">
                    <span>Posisi Kiri: {Math.round(selectedSlot.x * 100)}%</span>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.005}
                      value={selectedSlot.x}
                      onChange={(e) => updateSelectedSlot({ x: Number(e.target.value) })}
                      className="accent-[#141414] min-h-[32px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Posisi Atas: {Math.round(selectedSlot.y * 100)}%</span>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.005}
                      value={selectedSlot.y}
                      onChange={(e) => updateSelectedSlot({ y: Number(e.target.value) })}
                      className="accent-[#141414] min-h-[32px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Lebar: {Math.round(selectedSlot.width * 100)}%</span>
                    <input
                      type="range"
                      min={0.08}
                      max={1}
                      step={0.005}
                      value={selectedSlot.width}
                      onChange={(e) => updateSelectedSlot({ width: Number(e.target.value) })}
                      className="accent-[#141414] min-h-[32px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Tinggi: {Math.round(selectedSlot.height * 100)}%</span>
                    <input
                      type="range"
                      min={0.08}
                      max={1}
                      step={0.005}
                      value={selectedSlot.height}
                      onChange={(e) => updateSelectedSlot({ height: Number(e.target.value) })}
                      className="accent-[#141414] min-h-[32px]"
                    />
                  </label>
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-[#141414] bg-[#F3DCDC] border border-[#141414]/20 rounded-[12px] px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button type="button" variant="secondary" size="md" onClick={onClose}>
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={submitting || isOpaqueImage}
              >
                {submitting
                  ? 'Menyimpan...'
                  : editing
                    ? 'Simpan Perubahan'
                    : 'Publikasikan Frame'}
              </Button>
            </div>
          </div>

          {/* KOLOM KANAN: Pratinjau Interaktif Multi-Layer (Foto Simulasi di Belakang PNG) */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
                {isOpaqueImage
                  ? 'Pratinjau Interaktif (0% Transparan)'
                  : `Pratinjau Interaktif (${slots.length} slot · ${uniquePoses} pose unik)`}
              </p>
              {previewUrl && !isOpaqueImage && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowSlotGuides((v) => !v)}
                    aria-pressed={showSlotGuides}
                    className="min-h-[44px] px-2.5 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5"
                  >
                    {showSlotGuides ? (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{showSlotGuides ? 'Sembunyikan Garis' : 'Tampilkan Garis'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlots(buildDefaultSlotsForLayout(layoutType, isTwinStrip))}
                    className="min-h-[44px] px-2.5 text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </button>
                </div>
              )}
            </div>

            <div
              style={{
                backgroundImage:
                  'repeating-conic-gradient(#E8E4DA 0% 25%, #FBFAF6 0% 50%)',
                backgroundSize: '16px 16px',
              }}
              className="w-full min-h-[440px] rounded-[18px] border border-[var(--line)] p-5 flex items-center justify-center relative"
            >
              {previewUrl ? (
                <div
                  style={{
                    aspectRatio: `${canvasWidth} / ${canvasHeight}`,
                    maxHeight: '540px',
                    width: canvasWidth >= canvasHeight ? '100%' : 'auto',
                    height: canvasWidth >= canvasHeight ? 'auto' : '520px',
                  }}
                  className="relative max-w-full bg-white border border-black/15 overflow-hidden select-none"
                >
                  {/* Layer 1: Foto Simulasi berada DI BELAKANG PNG transparan frame */}
                  {!isOpaqueImage &&
                    slots.map((slot, idx) => {
                      const info = getSlotDisplayPoseNumber(slots, idx);
                      return (
                        <div
                          key={`sim-${idx}`}
                          aria-hidden="true"
                          style={{
                            left: `${slot.x * 100}%`,
                            top: `${slot.y * 100}%`,
                            width: `${slot.width * 100}%`,
                            height: `${slot.height * 100}%`,
                            background:
                              SLOT_DEMO_GRADIENTS[(info.num - 1) % SLOT_DEMO_GRADIENTS.length],
                          }}
                          className="absolute flex items-center justify-center overflow-hidden"
                        >
                          {/* Siluet potret minimalis untuk memverifikasi posisi wajah di balik tepi frame */}
                          <svg
                            viewBox="0 0 100 100"
                            className="w-3/5 h-3/5 text-[#141414]/20"
                            fill="currentColor"
                          >
                            <circle cx="50" cy="36" r="18" />
                            <path d="M 18 92 C 18 68 32 58 50 58 C 68 58 82 68 82 92 Z" />
                          </svg>
                        </div>
                      );
                    })}

                  {/* Layer 2: PNG Frame Transparan menumpuk di atas foto simulasi */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau frame PNG transparan"
                    className={`absolute inset-0 w-full h-full object-fill pointer-events-none z-10 ${
                      isOpaqueImage ? 'opacity-45' : ''
                    }`}
                  />

                  {/* Layer 3a: Indikator Visual jika PNG 0% Transparan (tidak menimpa slot palsu) */}
                  {isOpaqueImage && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-[#141414]/65">
                      <div className="w-full max-w-[260px] rounded-[16px] bg-[#FBFAF6] border border-[#141414] p-4 text-center flex flex-col items-center gap-2.5">
                        <div className="w-10 h-10 rounded-full bg-[#F3DCDC] text-[#141414] flex items-center justify-center">
                          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <p className="font-heading font-bold text-sm text-[#141414]">
                          PNG Tidak Transparan (0%)
                        </p>
                        <p className="text-[11px] text-[#5C5953] leading-relaxed">
                          Foto di belakang bingkai tidak akan terlihat karena area foto masih tertutup gambar solid. Hapus placeholder di Canva lalu ekspor PNG dengan centang <strong>Transparent background</strong>.
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="mt-1 min-h-[44px] px-4 rounded-full bg-[#141414] text-white text-xs font-semibold"
                        >
                          Unggah Ulang PNG Transparan
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Layer 3b: Kotak Garis Putus-Putus + Label Jelas di Setiap Lubang Terdeteksi */}
                  {!isOpaqueImage &&
                    showSlotGuides &&
                    slots.map((slot, idx) => {
                      const info = getSlotDisplayPoseNumber(slots, idx);
                      const isSel = idx === safeSelectedIdx;
                      return (
                        <button
                          key={`guide-${idx}`}
                          type="button"
                          onClick={() => setSelectedSlotIdx(idx)}
                          style={{
                            left: `${slot.x * 100}%`,
                            top: `${slot.y * 100}%`,
                            width: `${slot.width * 100}%`,
                            height: `${slot.height * 100}%`,
                          }}
                          title={`Klik untuk menyesuaikan Slot ${idx + 1}`}
                          className={`absolute z-20 flex flex-col items-center justify-center p-1 transition-colors ${
                            isSel
                              ? 'border-2 border-solid border-[#141414] bg-[#FFE066]/15'
                              : 'border-2 border-dashed border-[#141414]/75 hover:border-[#141414]'
                          }`}
                        >
                          <span
                            className={`px-2 py-0.5 rounded-full font-heading font-bold text-[10px] sm:text-[11px] leading-tight whitespace-nowrap ${
                              info.isDup
                                ? 'bg-[#FFE066] text-[#141414] border border-[#141414]'
                                : 'bg-[#141414] text-white'
                            }`}
                          >
                            {info.isDup ? `Duplikat Pose ${info.num}` : `Pose ${info.num}`}
                          </span>
                        </button>
                      );
                    })}
                </div>
              ) : (
                <div className="text-center max-w-xs">
                  <p className="font-heading font-semibold text-base text-[var(--ink)] mb-1">
                    Belum ada file PNG dipilih
                  </p>
                  <p className="text-xs text-[var(--mute)] leading-relaxed">
                    Unggah file PNG transparan Anda. Sistem otomatis memindai lubang foto, mengenali tipe layout, dan menampilkan pratinjau di sini.
                  </p>
                </div>
              )}
            </div>

            {slots.length > 0 && !isOpaqueImage && (
              <div className="flex flex-wrap gap-1.5">
                {slots.map((_, idx) => {
                  const info = getSlotDisplayPoseNumber(slots, idx);
                  const active = idx === safeSelectedIdx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedSlotIdx(idx)}
                      className={`min-h-[44px] px-3 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                      }`}
                    >
                      {info.isDup
                        ? `Slot ${idx + 1} · Duplikat Pose ${info.num}`
                        : `Slot ${idx + 1} · Pose ${info.num}`}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
