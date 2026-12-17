'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Image as ImageIcon,
  Maximize,
  Minimize,
  MousePointer2,
  Pencil,
  Shapes,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useStudioStore, type ToolType } from '@/store/useStudioStore';
import { ColorPicker } from './ColorPicker';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, fileToDataUrl } from '@/lib/image';
import {
  addImageFromUrl,
  deleteSelected,
  fitSelectedImage,
  setBackground,
  undoLast,
} from '@/lib/studioActions';
import { SetupStep } from './SetupStep';
import { Toolbar } from './Toolbar';
import { ToolPanel } from './ToolPanel';
import { StudioCanvas } from './StudioCanvas';

const MOBILE_TOOLS: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'upload', label: 'Unggah', icon: <ImageIcon size={16} aria-hidden="true" /> },
  { id: 'select', label: 'Warna', icon: <MousePointer2 size={16} aria-hidden="true" /> },
  { id: 'text', label: 'Teks', icon: <Type size={16} aria-hidden="true" /> },
  { id: 'draw', label: 'Gambar', icon: <Pencil size={16} aria-hidden="true" /> },
  { id: 'elements', label: 'Elemen', icon: <Shapes size={16} aria-hidden="true" /> },
  { id: 'photobooth', label: 'Photobooth', icon: <Camera size={16} aria-hidden="true" /> },
];

function getToolDrawerTitle(tool: ToolType): string {
  switch (tool) {
    case 'select':
      return 'Warna Latar & Objek';
    case 'upload':
      return 'Unggah & Atur Foto';
    case 'text':
      return 'Tambah & Edit Teks';
    case 'draw':
      return 'Gambar Bebas';
    case 'elements':
      return 'Elemen & Desain Orisinal';
    case 'photobooth':
      return 'Ambil Foto di Photobooth';
  }
}

function Workspace() {
  const {
    canvas,
    hasSelection,
    canvasConfig,
    selectedTool,
    setTool,
    setSetupComplete,
    bgColor,
    setBgColor,
    uploads,
    addUpload,
    removeUpload,
  } = useStudioStore();

  const quickFileRef = useRef<HTMLInputElement>(null);
  const [mobileDrawerTool, setMobileDrawerTool] = useState<ToolType | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (!mobileDrawerTool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerTool(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileDrawerTool]);

  const shapeLabel =
    canvasConfig.shape === 'round'
      ? 'Bulat'
      : canvasConfig.shape === 'square'
        ? 'Kotak'
        : 'Hati';

  const activeIsImage =
    hasSelection && canvas?.getActiveObject()?.type?.toLowerCase() === 'image';

  const handleQuickUpload = async (files: FileList | null) => {
    if (!canvas || !files || files.length === 0) return;
    setUploadError('');
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!ACCEPTED_TYPES.includes(file.type)) {
          setUploadError('Format harus PNG, JPG, WebP, GIF, atau SVG.');
          continue;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          setUploadError('Ukuran file maksimal 10 MB.');
          continue;
        }
        const src = await fileToDataUrl(file);
        await addImageFromUrl(canvas, src);
        addUpload({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          src,
        });
      }
      setTool('select');
    } catch {
      setUploadError('Gambar gagal dimuat, coba file lain.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 flex flex-col lg:flex-row lg:min-h-[78vh] rounded-[22px] overflow-hidden border border-[var(--line)] bg-[var(--paper)]">
      {/* Desktop Left Rail */}
      <div className="hidden lg:flex">
        <Toolbar />
      </div>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--line)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => setSetupComplete(false)}
            className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs sm:text-sm font-semibold text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
          >
            <span>{shapeLabel}</span>
            <span>· {canvasConfig.sizeLabel}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canvas}
              onClick={() => canvas && undoLast(canvas)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-40"
            >
              <Undo2 size={15} aria-hidden="true" />
              <span>Urungkan</span>
            </button>
            <button
              type="button"
              disabled={!canvas || !hasSelection}
              onClick={() => canvas && deleteSelected(canvas)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-40"
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Hapus</span>
            </button>
          </div>
        </div>

        {/* Centered Canvas Area */}
        <div className="w-full p-4 sm:p-6 flex flex-col items-center justify-center lg:flex-1">
          <StudioCanvas />
          <p className="mt-2.5 text-[11px] text-[var(--mute)] text-center">
            Geser gambar dengan 1 jari, cubit 2 jari untuk zoom in/out, atau tarik sudut untuk ubah ukuran &amp; putar. Garis putus-putus adalah batas potong.
          </p>
        </div>

        {/* MOBILE UPLOAD-FIRST PANEL (< lg) */}
        <div className="lg:hidden border-t border-[var(--line)] bg-[var(--surface)] p-4 flex flex-col gap-4">
          <input
            ref={quickFileRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            multiple
            className="hidden"
            onChange={(e) => {
              void handleQuickUpload(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Primary Upload CTA */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={!canvas || uploading}
              onClick={() => quickFileRef.current?.click()}
              className="w-full min-h-[48px] px-5 rounded-full bg-[var(--ink)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.99] transition disabled:opacity-45"
            >
              <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{uploading ? 'Memasang gambar...' : 'Unggah Foto / Gambar'}</span>
            </button>
            {uploadError && <p className="text-xs text-[#B91C1C]">{uploadError}</p>}
          </div>

          {/* Quick Fit/Fill when an image is selected */}
          {activeIsImage && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => canvas && fitSelectedImage(canvas, 'fit')}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5"
              >
                <Minimize size={15} aria-hidden="true" />
                <span>Foto Pas</span>
              </button>
              <button
                type="button"
                onClick={() => canvas && fitSelectedImage(canvas, 'fill')}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5"
              >
                <Maximize size={15} aria-hidden="true" />
                <span>Foto Penuh</span>
              </button>
            </div>
          )}

          {/* Quick Sticker Background Swatches */}
          <div>
            <p className="text-xs font-semibold text-[var(--ink)] mb-2">Warna Latar</p>
            <ColorPicker
              compact
              value={bgColor}
              onChange={(c) => {
                setBgColor(c);
                if (canvas) setBackground(canvas, c);
              }}
            />
          </div>

          {/* Quick Re-add Uploads */}
          {uploads.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[var(--ink)] mb-2">Foto yang Diunggah</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {uploads.map((u) => (
                  <div key={u.id} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!canvas) return;
                        await addImageFromUrl(canvas, u.src);
                        setTool('select');
                      }}
                      className="w-14 h-14 rounded-[12px] overflow-hidden border border-[var(--line)] bg-[var(--paper)] block"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={u.src} alt={u.name} className="w-full h-full object-cover" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus ${u.name}`}
                      onClick={() => removeUpload(u.id)}
                      className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-white border border-[var(--line)] text-[var(--ink)] flex items-center justify-center"
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Scrollable Toolbar for Secondary Tools (opens Bottom Sheet) */}
          <div className="pt-2 border-t border-[var(--line)]">
            <p className="text-[11px] font-medium text-[var(--mute)] mb-2">Alat Tambahan</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {MOBILE_TOOLS.map((t) => {
                const isActive =
                  mobileDrawerTool === t.id ||
                  (mobileDrawerTool === null && selectedTool === t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      if (t.id === 'upload') {
                        quickFileRef.current?.click();
                        return;
                      }
                      setTool(t.id);
                      setMobileDrawerTool(t.id);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[var(--ink)] text-white border-[var(--ink)]'
                        : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)]'
                    }`}
                  >
                    {t.icon}
                    <span>{t.label}</span>
                  </button>
                );
              })}
              <Link
                href="/photobooth"
                className="min-h-[44px] px-3.5 rounded-full border border-[var(--line)] bg-[#FFE066] text-[#141414] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Camera size={16} aria-hidden="true" />
                <span>Buka Booth</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Right ToolPanel */}
      <div className="hidden lg:flex">
        <ToolPanel />
      </div>

      {/* Mobile Bottom Sheet Drawer for Secondary Tools (Teks, Gambar, Elemen, Warna) */}
      {mobileDrawerTool && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/45 flex items-end justify-center"
          onClick={() => setMobileDrawerTool(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={getToolDrawerTitle(mobileDrawerTool)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[72dvh] flex flex-col rounded-t-[24px] bg-[var(--surface)] border-t border-[var(--line)] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--line)] shrink-0">
              <h2 className="font-heading font-bold text-base text-[var(--ink)]">
                {getToolDrawerTitle(mobileDrawerTool)}
              </h2>
              <button
                type="button"
                aria-label="Tutup panel alat"
                onClick={() => setMobileDrawerTool(null)}
                className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              <ToolPanel />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Studio() {
  const setupComplete = useStudioStore((s) => s.setupComplete);
  return setupComplete ? <Workspace /> : <SetupStep />;
}
