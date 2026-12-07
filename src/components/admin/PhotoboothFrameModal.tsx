'use client';
import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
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

const SLOT_DEMO_BG = [
  '#E5DDD0',
  '#D8CFC1',
  '#EBD8CE',
  '#D4DFD7',
  '#DDD6E6',
  '#E8DFC5',
];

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

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(editing?.frameImageUrl ?? '');
  const [detectStatus, setDetectStatus] = useState<string>('');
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

  const runDetectionOnImage = (img: HTMLImageElement, twinOverride?: boolean) => {
    const result = detectTransparentSlotsFromImage(img, {
      isTwinStrip: twinOverride,
    });
    setCanvasWidth(result.canvasWidth);
    setCanvasHeight(result.canvasHeight);

    if (result.slots.length > 0) {
      setSlots(result.slots);
      setSelectedSlotIdx(0);
      if (twinOverride === undefined && result.autoDetectedTwin) {
        setIsTwinStrip(true);
        setLayoutType('twin_strip');
      }
      const uniqueCount = result.slots.filter((s) => s.duplicateOf === undefined).length;
      setDetectStatus(
        `Terdeteksi ${result.slots.length} lubang foto (${uniqueCount} pose unik) pada kanvas ${result.canvasWidth} x ${result.canvasHeight} px.`
      );
    } else {
      const fallback = buildDefaultSlotsForLayout(layoutType, twinOverride ?? isTwinStrip);
      setSlots(fallback);
      setSelectedSlotIdx(0);
      setDetectStatus(
        'Tidak ditemukan lubang transparan (alpha < 20). Slot standar dipasang dan dapat Anda sesuaikan manual di bawah.'
      );
    }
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
      runDetectionOnImage(img);
    };
    img.src = objUrl;
  };

  const handleRedetect = () => {
    if (loadedImageRef.current) {
      runDetectionOnImage(loadedImageRef.current, isTwinStrip);
      return;
    }
    if (!previewUrl) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImageRef.current = img;
      runDetectionOnImage(img, isTwinStrip);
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
    }
    setSlots((prev) => applyTwinStripPairing(prev, nextTwin));
  };

  const handleLayoutChange = (nextLayout: PhotoboothFrameLayoutType) => {
    setLayoutType(nextLayout);
    if (nextLayout === 'twin_strip') {
      setIsTwinStrip(true);
      setSlots((prev) =>
        prev.length > 0
          ? applyTwinStripPairing(prev, true)
          : buildDefaultSlotsForLayout('twin_strip', true)
      );
    } else if (slots.length === 0) {
      setSlots(buildDefaultSlotsForLayout(nextLayout, isTwinStrip));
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
                Ekspor PNG dengan area lubang foto transparan (alpha kosong). Detektor otomatis akan membaca bentuk melengkung maupun ornamen yang menumpuk tepi foto.
              </p>
            </div>

            {/* Nama Frame */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frame-name" className="text-xs font-semibold text-[var(--ink)]">
                Nama Frame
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

            {/* Tipe Layout */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="frame-layout" className="text-xs font-semibold text-[var(--ink)]">
                Tipe Layout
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

            {/* Unggah File PNG */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                File Frame PNG Transparan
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
              {detectStatus && (
                <p className="text-xs font-medium text-[#141414] bg-[#DCEEE5] border border-[#141414]/15 rounded-[10px] px-3 py-2">
                  {detectStatus}
                </p>
              )}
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
                      Foto di kolom kiri otomatis terduplikasi ke kolom kanan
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
            {selectedSlot && (
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Sesuaikan Slot #{safeSelectedIdx + 1} (Pose{' '}
                    {getSlotDisplayPoseNumber(slots, safeSelectedIdx).num})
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
              <Button type="submit" variant="primary" size="md" disabled={submitting}>
                {submitting
                  ? 'Menyimpan...'
                  : editing
                    ? 'Simpan Perubahan'
                    : 'Publikasikan Frame'}
              </Button>
            </div>
          </div>

          {/* KOLOM KANAN: Pratinjau Interaktif Multi-Layer (Simulasi Foto + PNG Overlay) */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
                Pratinjau Interaktif ({slots.length} slot · {uniquePoses} pose unik)
              </p>
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => setSlots(buildDefaultSlotsForLayout(layoutType, isTwinStrip))}
                  className="min-h-[44px] px-2.5 text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Slot Standar
                </button>
              )}
            </div>

            <div
              style={{
                backgroundImage:
                  'repeating-conic-gradient(#E8E4DA 0% 25%, #FBFAF6 0% 50%)',
                backgroundSize: '16px 16px',
              }}
              className="w-full min-h-[440px] rounded-[18px] border border-[var(--line)] p-5 flex items-center justify-center"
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
                  {/* Layer 1: Kotak Simulasi Foto di bawah frame PNG */}
                  {slots.map((slot, idx) => {
                    const info = getSlotDisplayPoseNumber(slots, idx);
                    const isSel = idx === safeSelectedIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedSlotIdx(idx)}
                        style={{
                          left: `${slot.x * 100}%`,
                          top: `${slot.y * 100}%`,
                          width: `${slot.width * 100}%`,
                          height: `${slot.height * 100}%`,
                          backgroundColor: SLOT_DEMO_BG[(info.num - 1) % SLOT_DEMO_BG.length],
                        }}
                        className={`absolute flex flex-col items-center justify-center transition-all ${
                          isSel ? 'ring-2 ring-inset ring-[#141414]' : ''
                        }`}
                        title={`Klik untuk menyesuaikan Slot ${idx + 1}`}
                      >
                        <span className="px-2.5 py-1 rounded-full bg-[#141414] text-white font-heading font-bold text-xs">
                          Pose {info.num}
                        </span>
                        {info.isDup && (
                          <span className="mt-1 px-2 py-0.5 rounded-full bg-[#FFE066] text-[#141414] text-[10px] font-semibold">
                            Duplikat
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Layer 2: PNG Frame Transparan menumpuk di lapisan paling atas */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau frame PNG transparan"
                    className="absolute inset-0 w-full h-full object-fill pointer-events-none z-10"
                  />

                  {/* Layer 3: Indikator tipis slot aktif agar mudah diedit di atas ilustrasi */}
                  {selectedSlot && (
                    <div
                      aria-hidden="true"
                      style={{
                        left: `${selectedSlot.x * 100}%`,
                        top: `${selectedSlot.y * 100}%`,
                        width: `${selectedSlot.width * 100}%`,
                        height: `${selectedSlot.height * 100}%`,
                      }}
                      className="absolute z-20 pointer-events-none border-2 border-dashed border-[#141414]"
                    />
                  )}
                </div>
              ) : (
                <div className="text-center max-w-xs">
                  <p className="font-heading font-semibold text-base text-[var(--ink)] mb-1">
                    Belum ada file PNG dipilih
                  </p>
                  <p className="text-xs text-[var(--mute)] leading-relaxed">
                    Unggah file PNG transparan Anda. Sistem otomatis mendeteksi posisi lubang foto dan menampilkan pratinjau bernomor di sini.
                  </p>
                </div>
              )}
            </div>

            {slots.length > 0 && (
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
                      Slot {idx + 1} (Pose {info.num}
                      {info.isDup ? ' · Dup' : ''})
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
