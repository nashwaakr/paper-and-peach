'use client';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  ImagePlus,
  Scan,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  SlotPreviewEditor,
  type SlotEditorMode,
} from '@/components/admin/SlotPreviewEditor';
import {
  FRAME_LAYOUT_SPECS,
  getFrameLayoutSpec,
  type FrameSlot,
  type PhotoboothFrame,
  type PhotoboothFrameLayoutType,
} from '@/types/photoboothFrame';
import {
  applyTwinStripPairing,
  autoPunchCanvaFrameImage,
  buildDefaultSlotsForLayout,
  detectTransparentSlotsFromImage,
  magicWandPunchFrameImage,
} from '@/lib/frameSlotDetector';

interface PhotoboothFrameModalProps {
  open: boolean;
  editing: PhotoboothFrame | null;
  onClose: () => void;
  onSaved: (frame: PhotoboothFrame, isEdit: boolean) => void;
}

interface ImageSnapshot {
  file: File | null;
  previewUrl: string;
}

const OPAQUE_PNG_WARNING =
  'File PNG ini belum memiliki area lubang transparan (0% transparan). Klik tombol "Klik Lubangi" pada pratinjau untuk melubangi area foto langsung di sini, atau ekspor ulang PNG dengan Transparent Background.';

function makePunchedPngFile(blob: Blob, originalName?: string): File {
  const base = (originalName ?? 'frame-photobooth').replace(/\.png$/i, '');
  return new File([blob], `${base}-transparent.png`, { type: 'image/png' });
}

function getExpectedSlotCount(layoutType: PhotoboothFrameLayoutType): number {
  if (layoutType === 'single_1') return 1;
  if (layoutType === 'strip_3') return 3;
  if (layoutType === 'strip_4') return 4;
  if (layoutType === 'grid_2x2') return 4;
  return 6;
}

function loadImageElement(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar frame.'));
    img.src = src;
  });
}

export function PhotoboothFrameModal({
  open,
  editing,
  onClose,
  onSaved,
}: PhotoboothFrameModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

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
  const [editorMode, setEditorMode] = useState<SlotEditorMode>('edit');

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(editing?.frameImageUrl ?? '');
  const [imageHistory, setImageHistory] = useState<ImageSnapshot[]>([]);
  const [hasCanvaPlaceholders, setHasCanvaPlaceholders] = useState<boolean>(false);
  const [busyPunch, setBusyPunch] = useState<boolean>(false);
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
    const urls = createdBlobUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  if (!open) return null;

  const spec = getFrameLayoutSpec(layoutType);

  const registerBlobUrl = (blob: Blob | File): string => {
    const url = URL.createObjectURL(blob);
    createdBlobUrlsRef.current.push(url);
    return url;
  };

  const applyDetectionResult = (
    img: HTMLImageElement,
    preserveManualTwin = false,
    statusPrefix = ''
  ) => {
    const result = detectTransparentSlotsFromImage(img, {
      isTwinStrip: preserveManualTwin ? isTwinStrip : undefined,
      alphaThreshold: 40,
    });

    setCanvasWidth(result.canvasWidth);
    setCanvasHeight(result.canvasHeight);
    setHasCanvaPlaceholders(result.hasCanvaPlaceholders);

    if (!result.hasTransparency) {
      setIsOpaqueImage(true);
      setTransparencyWarning(OPAQUE_PNG_WARNING);
      setDetectStatus('');
      setSlots([]);
      setSelectedSlotIdx(0);
      return result;
    }

    setIsOpaqueImage(false);
    setTransparencyWarning('');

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
        `${statusPrefix}Terdeteksi otomatis: ${detectedSpec.label} (${result.slots.length} lubang, ${uniqueCount} pose unik) pada kanvas ${result.canvasWidth} x ${result.canvasHeight} px (${result.transparentPercent}% area transparan).`
      );
      return result;
    }

    const fallback = buildDefaultSlotsForLayout(layoutType, isTwinStrip);
    setSlots(fallback);
    setSelectedSlotIdx(0);
    setTransparencyWarning(
      `Area transparan terdeteksi (${result.transparentPercent}%), namun belum ditemukan lubang foto utama (>= 2% kanvas). Gunakan "Klik Lubangi" atau seret kotak slot langsung di pratinjau.`
    );
    setDetectStatus('');
    return result;
  };

  const ensureLoadedImage = async (): Promise<HTMLImageElement | null> => {
    if (loadedImageRef.current) return loadedImageRef.current;
    if (!previewUrl) return null;
    try {
      const img = await loadImageElement(previewUrl, !previewUrl.startsWith('blob:'));
      loadedImageRef.current = img;
      return img;
    } catch {
      setError('Gagal membaca piksel gambar. Unggah ulang file PNG untuk memprosesnya.');
      return null;
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    if (picked.type !== 'image/png') {
      setError('Format frame harus PNG (.png).');
      return;
    }
    if (picked.size > 15 * 1024 * 1024) {
      setError('Ukuran file frame maksimal 15 MB.');
      return;
    }

    setError('');
    setEditorMode('edit');
    setImageHistory([]);

    const objUrl = registerBlobUrl(picked);
    setFile(picked);
    setPreviewUrl(objUrl);

    try {
      const img = await loadImageElement(objUrl);
      loadedImageRef.current = img;

      const initial = detectTransparentSlotsFromImage(img, { alphaThreshold: 40 });

      // Jika file berasal dari Canva yang masih berisi placeholder langit biru + bukit hijau,
      // langsung lubangi otomatis sambil menyimpan versi asli di riwayat Urungkan.
      if (initial.hasCanvaPlaceholders) {
        setBusyPunch(true);
        try {
          const punched = await autoPunchCanvaFrameImage(img);
          if (punched && punched.punchedRegions > 0) {
            const punchedFile = makePunchedPngFile(punched.blob, picked.name);
            const punchedUrl = registerBlobUrl(punchedFile);
            const punchedImg = await loadImageElement(punchedUrl);

            setImageHistory([{ file: picked, previewUrl: objUrl }]);
            setFile(punchedFile);
            setPreviewUrl(punchedUrl);
            loadedImageRef.current = punchedImg;
            applyDetectionResult(
              punchedImg,
              false,
              `${punched.punchedRegions} placeholder bawaan Canva otomatis dilubangi. `
            );
            return;
          }
        } finally {
          setBusyPunch(false);
        }
      }

      applyDetectionResult(img, false);
    } catch {
      setError('File PNG tidak dapat dibaca. Coba pilih file PNG lainnya.');
    }
  };

  const handleAutoPunchCanva = async () => {
    setError('');
    const img = await ensureLoadedImage();
    if (!img) return;

    setBusyPunch(true);
    try {
      const punched = await autoPunchCanvaFrameImage(img);
      if (!punched || punched.punchedRegions === 0) {
        setTransparencyWarning(
          'Tidak ditemukan area placeholder Canva yang bisa dilubangi otomatis. Gunakan alat "Klik Lubangi" untuk mengklik tiap lubang foto.'
        );
        setHasCanvaPlaceholders(false);
        return;
      }

      const punchedFile = makePunchedPngFile(punched.blob, file?.name ?? name);
      const punchedUrl = registerBlobUrl(punchedFile);
      const punchedImg = await loadImageElement(punchedUrl);

      setImageHistory((prev) => [...prev, { file, previewUrl }]);
      setFile(punchedFile);
      setPreviewUrl(punchedUrl);
      loadedImageRef.current = punchedImg;
      setEditorMode('edit');
      applyDetectionResult(
        punchedImg,
        false,
        `${punched.punchedRegions} placeholder Canva berhasil dilubangi. `
      );
    } catch {
      setError('Gagal memproses pelubangan otomatis pada gambar ini.');
    } finally {
      setBusyPunch(false);
    }
  };

  const handleMagicWandClick = async (normX: number, normY: number) => {
    setError('');
    const img = await ensureLoadedImage();
    if (!img) return;

    setBusyPunch(true);
    try {
      const punched = await magicWandPunchFrameImage(img, normX, normY);
      if (!punched || punched.erasedPixels === 0) {
        setDetectStatus('Titik yang diklik sudah transparan. Klik pada area berwarna solid di dalam bingkai.');
        return;
      }

      const punchedFile = makePunchedPngFile(punched.blob, file?.name ?? name);
      const punchedUrl = registerBlobUrl(punchedFile);
      const punchedImg = await loadImageElement(punchedUrl);

      setImageHistory((prev) => [...prev, { file, previewUrl }]);
      setFile(punchedFile);
      setPreviewUrl(punchedUrl);
      loadedImageRef.current = punchedImg;
      applyDetectionResult(punchedImg, false, 'Area berhasil dilubangi. ');
    } catch {
      setError('Gagal melubangi area gambar. Coba unggah ulang file PNG lokal.');
    } finally {
      setBusyPunch(false);
    }
  };

  const handleUndoImage = async () => {
    if (imageHistory.length === 0) return;
    const prevSnapshot = imageHistory[imageHistory.length - 1];
    setImageHistory((prev) => prev.slice(0, -1));
    setFile(prevSnapshot.file);
    setPreviewUrl(prevSnapshot.previewUrl);

    try {
      const img = await loadImageElement(
        prevSnapshot.previewUrl,
        !prevSnapshot.previewUrl.startsWith('blob:')
      );
      loadedImageRef.current = img;
      applyDetectionResult(img, false, 'Perubahan gambar dibatalkan. ');
    } catch {
      loadedImageRef.current = null;
    }
  };

  const handleRedetect = async () => {
    setError('');
    const img = await ensureLoadedImage();
    if (!img) return;
    applyDetectionResult(img, false);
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
    const nextTwin = nextLayout === 'twin_strip';
    setIsTwinStrip(nextTwin);

    if (isOpaqueImage) return;

    const expected = getExpectedSlotCount(nextLayout);
    setSlots((prev) => {
      if (prev.length === expected) {
        return applyTwinStripPairing(prev, nextTwin);
      }
      return buildDefaultSlotsForLayout(nextLayout, nextTwin);
    });
    setSelectedSlotIdx(0);
  };

  const handleAddDrawnSlot = (drawn: FrameSlot) => {
    const next = applyTwinStripPairing([...slots, drawn], isTwinStrip);
    setSlots(next);
    setSelectedSlotIdx(next.length - 1);
  };

  const handleAddQuickSlot = () => {
    const offset = (slots.length % 4) * 0.04;
    const newSlot: FrameSlot = {
      x: Math.min(0.65, 0.1 + offset),
      y: Math.min(0.68, 0.1 + offset),
      width: isTwinStrip ? 0.38 : 0.72,
      height: 0.22,
    };
    const next = applyTwinStripPairing([...slots, newSlot], isTwinStrip);
    setSlots(next);
    setSelectedSlotIdx(next.length - 1);
  };

  const handleDeleteSlot = (idx: number) => {
    if (slots.length <= 1) return;
    const filtered = slots.filter((_, i) => i !== idx);
    const next = applyTwinStripPairing(filtered, isTwinStrip);
    setSlots(next);
    setSelectedSlotIdx(Math.max(0, Math.min(idx - 1, next.length - 1)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Nama frame minimal 2 karakter.');
      return;
    }
    if (!editing && !file) {
      setError('Pilih file PNG frame terlebih dahulu.');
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4"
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
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Panduan Ukuran Kanvas (Dapat diklik langsung untuk memilih layout) */}
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                Panduan Ukuran Kanvas PNG (Canva / Figma)
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {FRAME_LAYOUT_SPECS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleLayoutChange(s.id)}
                    aria-pressed={layoutType === s.id}
                    className={`min-h-[48px] text-left rounded-[10px] px-2.5 py-2 border transition-colors ${
                      layoutType === s.id
                        ? 'bg-[#FFE066] border-[#141414] text-[#141414]'
                        : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)] hover:border-[#141414]'
                    }`}
                  >
                    <span className="block font-semibold">{s.label}</span>
                    <span className="block font-mono text-[11px] opacity-85">{s.recommendedSize}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[var(--mute)] mt-2.5 leading-relaxed">
                Unggah PNG dari Canva atau Figma. Placeholder bawaan Canva (langit biru dan bukit hijau) otomatis dilubangi, atau pakai alat <strong>Klik Lubangi</strong> di sebelah kanan.
              </p>
            </div>

            {/* 1. File Frame PNG */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                1. File Frame PNG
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
                  {previewUrl ? 'Ganti File PNG' : 'Pilih File PNG'}
                </button>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={handleRedetect}
                    disabled={busyPunch}
                    className="min-h-[44px] px-3.5 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Scan className="w-4 h-4" aria-hidden="true" />
                    Deteksi Ulang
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

            {/* 2. Nama Frame */}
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

            {/* 3. Tipe Layout */}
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
                disabled={submitting || busyPunch || isOpaqueImage}
              >
                {submitting
                  ? 'Menyimpan...'
                  : editing
                    ? 'Simpan Perubahan'
                    : 'Publikasikan Frame'}
              </Button>
            </div>
          </div>

          {/* KOLOM KANAN: Pratinjau Interaktif Langsung (Seret, Resize, Gambar Kotak, & Klik Lubangi) */}
          <div className="lg:col-span-7">
            <SlotPreviewEditor
              previewUrl={previewUrl}
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              slots={slots}
              selectedSlotIdx={selectedSlotIdx}
              isOpaqueImage={isOpaqueImage}
              hasCanvaPlaceholders={hasCanvaPlaceholders}
              showSlotGuides={showSlotGuides}
              editorMode={editorMode}
              canUndoImage={imageHistory.length > 0}
              busyPunch={busyPunch}
              onSelectSlot={setSelectedSlotIdx}
              onChangeSlots={setSlots}
              onAddDrawnSlot={handleAddDrawnSlot}
              onAddQuickSlot={handleAddQuickSlot}
              onDeleteSlot={handleDeleteSlot}
              onMagicWandClick={handleMagicWandClick}
              onAutoPunchCanva={handleAutoPunchCanva}
              onUndoImage={handleUndoImage}
              onToggleGuides={() => setShowSlotGuides((v) => !v)}
              onChangeMode={setEditorMode}
              onUploadClick={() => fileInputRef.current?.click()}
              onResetStandard={() => {
                setSlots(buildDefaultSlotsForLayout(layoutType, isTwinStrip));
                setSelectedSlotIdx(0);
              }}
            />
          </div>
        </form>
      </div>
    </div>
  );
}
