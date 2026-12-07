'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  CircleDot,
  Download,
  FileImage,
  Minus,
  Paintbrush,
  Plus,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sticker,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { useCartStore } from '@/store/useCartStore';
import { formatPrice } from '@/lib/pricing';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import {
  FRAME_THEMES,
  PAPER_FINISHES,
  PIN_FINISHES,
  PIN_SIZES,
  STICKER_FINISHES,
  STICKER_SIZES,
  getFrameTheme,
  getLayoutOption,
  getPhotoboothUnitPrice,
  getPrintShape,
  type FrameThemeId,
  type PhotoLayout,
  type PrintMode,
  type SingleAspect,
} from '@/lib/photoboothConfig';
import {
  canShareFile,
  canvasToBlob,
  composeCustomFramePhotos,
  composePhotos,
  composePinPhoto,
  saveBlob,
  shareBlob,
} from '@/lib/composePhotos';
import {
  frameLayoutToPricingLayout,
  getFrameLayoutSpec,
  type PhotoboothFrame,
} from '@/types/photoboothFrame';
import type { ProductFinish } from '@/types/product';
import { Button } from '@/components/ui/Button';

interface PhotoResultProps {
  photos: string[];
  layout: PhotoLayout;
  singleAspect: SingleAspect;
  frameTheme: FrameThemeId;
  customFrame?: PhotoboothFrame | null;
  caption: string;
  showDate: boolean;
  onChangeFrameTheme: (theme: FrameThemeId) => void;
  onChangeCaption: (val: string) => void;
  onChangeShowDate: (val: boolean) => void;
  onRetakeSlot: (slotIndex: number) => void;
  onRetakeAll: () => void;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildExportFilename(suffix: string): string {
  return `paper-and-peach-${suffix}-${Date.now()}.png`;
}

async function uploadPhotoboothPngToSupabase(blob: Blob, fallbackDataUrl: string): Promise<string> {
  if (!getSupabaseEnv().isConfigured) return fallbackDataUrl;
  try {
    const supabase = createBrowserSupabaseClient();
    const randomPart =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().slice(0, 10)
        : Math.random().toString(36).slice(2, 10);
    const storagePath = `photobooth/pb-${Date.now()}-${randomPart}.png`;

    const { error: uploadError } = await supabase.storage
      .from('custom-uploads')
      .upload(storagePath, blob, {
        contentType: 'image/png',
        upsert: false,
      });

    if (uploadError) {
      return fallbackDataUrl;
    }

    const { data } = supabase.storage.from('custom-uploads').getPublicUrl(storagePath);
    return data.publicUrl || fallbackDataUrl;
  } catch {
    return fallbackDataUrl;
  }
}

export function PhotoResult({
  photos,
  layout,
  singleAspect,
  frameTheme,
  customFrame = null,
  caption,
  showDate,
  onChangeFrameTheme,
  onChangeCaption,
  onChangeShowDate,
  onRetakeSlot,
  onRetakeAll,
}: PhotoResultProps) {
  const router = useRouter();
  const addLayer = useStudioStore((s) => s.addLayer);
  const setSetupComplete = useStudioStore((s) => s.setSetupComplete);
  const setProductId = useStudioStore((s) => s.setProductId);
  const addItem = useCartStore((s) => s.addItem);

  const effectivePricingLayout: PhotoLayout = customFrame
    ? frameLayoutToPricingLayout(customFrame.layoutType)
    : layout;
  const layoutOpt = getLayoutOption(effectivePricingLayout);
  const customSpec = customFrame ? getFrameLayoutSpec(customFrame.layoutType) : null;
  const theme = getFrameTheme(frameTheme);

  const [printMode, setPrintMode] = useState<PrintMode>('paper');
  const [paperFinish, setPaperFinish] = useState<ProductFinish>('glossy');
  const [stickerSize, setStickerSize] = useState<string>(
    effectivePricingLayout === 'single' ? '5 cm' : 'Lembar A6'
  );
  const [stickerFinish, setStickerFinish] = useState<ProductFinish>('glossy');
  const [pinSize, setPinSize] = useState<string>('44 mm');
  const [pinFinish, setPinFinish] = useState<ProductFinish>('glossy');
  const [pinSlotIndex, setPinSlotIndex] = useState<number>(0);
  const [pinZoom, setPinZoom] = useState<number>(1.08);
  const [pinOffsetX, setPinOffsetX] = useState<number>(0);
  const [pinOffsetY, setPinOffsetY] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<'cart' | 'download' | 'share' | 'studio' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState<boolean>(false);

  const safePinSlot = Math.min(pinSlotIndex, Math.max(0, photos.length - 1));
  const pinPhotoSrc = photos[safePinSlot] ?? photos[0] ?? '';

  const activeSize =
    printMode === 'paper'
      ? layoutOpt.paperSizeLabel
      : printMode === 'sticker'
        ? stickerSize
        : pinSize;

  const activeFinish: ProductFinish =
    printMode === 'paper'
      ? paperFinish
      : printMode === 'sticker'
        ? stickerFinish
        : pinFinish;

  const unitPrice = getPhotoboothUnitPrice({
    mode: printMode,
    layout: effectivePricingLayout,
    size: activeSize,
    finish: activeFinish,
  });

  // Render preview komposisi live setiap kali bingkai, teks, tanggal, atau mode cetak berubah
  useEffect(() => {
    if (photos.length === 0 || printMode === 'pin') return;
    let cancelled = false;

    const renderPreview = async () => {
      try {
        const canvas = customFrame
          ? await composeCustomFramePhotos(photos, customFrame, {
              stickerBorder: printMode === 'sticker',
            })
          : await composePhotos(photos, {
              layout,
              singleAspect,
              frameTheme,
              caption,
              showDate,
              stickerBorder: printMode === 'sticker',
            });
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL('image/png'));
          setRendering(false);
        }
      } catch {
        if (!cancelled) setRendering(false);
      }
    };

    void renderPreview();
    return () => {
      cancelled = true;
    };
  }, [photos, layout, singleAspect, frameTheme, customFrame, caption, showDate, printMode]);

  const buildFinalCanvas = async (): Promise<HTMLCanvasElement> => {
    if (printMode === 'pin') {
      return composePinPhoto(pinPhotoSrc, {
        zoom: pinZoom,
        offsetX: pinOffsetX,
        offsetY: pinOffsetY,
        frameColor: theme.bg,
      });
    }
    if (customFrame) {
      return composeCustomFramePhotos(photos, customFrame, {
        stickerBorder: printMode === 'sticker',
      });
    }
    return composePhotos(photos, {
      layout,
      singleAspect,
      frameTheme,
      caption,
      showDate,
      stickerBorder: printMode === 'sticker',
    });
  };

  const handleAddToCart = async () => {
    if (photos.length === 0) return;
    setBusyAction('cart');
    setError(null);
    setNotice(null);
    try {
      const canvas = await buildFinalCanvas();
      const blob = await canvasToBlob(canvas);
      const fallbackDataUrl = canvas.toDataURL('image/png');
      const uploadedUrl = await uploadPhotoboothPngToSupabase(blob, fallbackDataUrl);

      const productId =
        printMode === 'paper'
          ? `photobooth-paper-${effectivePricingLayout}`
          : printMode === 'sticker'
            ? 'photobooth-sticker'
            : 'photobooth-pin';

      const frameSuffix = customFrame ? customFrame.name : layoutOpt.label;
      const productName =
        printMode === 'paper'
          ? `Photobooth Paper (${frameSuffix})`
          : printMode === 'sticker'
            ? `Sticker Photobooth (${customFrame ? customFrame.name : effectivePricingLayout === 'single' ? 'Die-Cut' : 'Kiss-Cut'})`
            : `Pin Photobooth ${pinSize}`;

      const category =
        printMode === 'paper'
          ? 'photobooth'
          : printMode === 'sticker'
            ? 'stickers'
            : 'pins';

      addItem({
        id: createId('pb'),
        itemType: 'custom_print',
        productId,
        productName,
        category,
        shape: getPrintShape(printMode, effectivePricingLayout),
        size: activeSize,
        finish: activeFinish,
        quantity,
        pricePerUnit: unitPrice,
        designImageUrl: uploadedUrl,
      });

      setAddedToCart(true);
      setNotice(`${productName} berhasil masuk ke keranjang.`);
    } catch {
      setError('Gagal menyiapkan berkas cetak. Silakan coba lagi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async () => {
    if (photos.length === 0) return;
    setBusyAction('download');
    setError(null);
    setNotice(null);
    try {
      const canvas = await buildFinalCanvas();
      const blob = await canvasToBlob(canvas);
      const suffix = printMode === 'pin' ? `pin-${pinSize.replace(/\s+/g, '')}` : layout;
      const result = await saveBlob(blob, buildExportFilename(suffix));
      if (result === 'saved') setNotice('Hasil foto tersimpan ke folder pilihan Anda.');
      if (result === 'downloaded') setNotice('Hasil foto berhasil diunduh ke perangkat Anda.');
    } catch {
      setError('Berkas PNG belum dapat diunduh saat ini. Coba lagi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    if (photos.length === 0) return;
    setBusyAction('share');
    setError(null);
    setNotice(null);
    try {
      const canvas = await buildFinalCanvas();
      const blob = await canvasToBlob(canvas);
      const filename = buildExportFilename(layout);
      if (canShareFile(blob, filename)) {
        await shareBlob(blob, filename);
      } else {
        await saveBlob(blob, filename);
        setNotice('Browser tidak mendukung berbagi langsung. Berkas diunduh ke perangkat Anda.');
      }
    } catch {
      setError('Hasil foto belum dapat dibagikan saat ini.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenInStudio = async () => {
    if (photos.length === 0) return;
    setBusyAction('studio');
    setError(null);
    try {
      const canvas = await buildFinalCanvas();
      const width = 320;
      const height = Math.round((canvas.height / canvas.width) * width);

      setProductId(printMode === 'pin' ? 'pin-custom' : 'sticker-diecut');
      addLayer({
        id: createId('photo-layer'),
        type: 'image',
        x: 0,
        y: 0,
        width,
        height,
        rotation: 0,
        src: canvas.toDataURL('image/png'),
      });
      setSetupComplete(true);
      router.push('/studio');
    } catch {
      setError('Gagal membuka hasil foto di Design Studio. Coba lagi.');
      setBusyAction(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* KOLOM KIRI: Preview Cetak Live & Pengaturan Bingkai / Ulangi Pose */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[24px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
                Pratinjau Cetak Langsung
              </p>
              <h2 className="font-heading font-bold text-xl text-[var(--ink)] tracking-[-0.03em]">
                {printMode === 'paper'
                  ? `Kertas Photobooth (${layoutOpt.paperSizeLabel})`
                  : printMode === 'sticker'
                    ? `Stiker ${layout === 'single' ? 'Die-Cut' : 'Kiss-Cut'} (${stickerSize})`
                    : `Pin Bundar ${pinSize} (Pose ${safePinSlot + 1})`}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)] capitalize">
              {activeFinish === 'matte' ? 'Matte' : 'Glossy'}
            </span>
          </div>

          {/* Kanvas Preview Sesuai Bentuk Cetak */}
          <div className="w-full min-h-[340px] sm:min-h-[420px] rounded-[18px] border border-[var(--line)] bg-[var(--paper)] p-5 sm:p-7 flex flex-col items-center justify-center relative overflow-hidden">
            {printMode === 'pin' ? (
              <div className="flex flex-col items-center gap-4 w-full">
                {/* Preview Pin Bundar Interaktif */}
                <div className="relative flex items-center justify-center">
                  <div
                    className="w-60 h-60 sm:w-72 sm:h-72 rounded-full p-2.5 border-2 border-[#141414]/25 bg-gradient-to-br from-[#EFECE5] to-[#C8C5BD] flex items-center justify-center"
                  >
                    <div
                      style={{ backgroundColor: theme.bg }}
                      className="relative w-full h-full rounded-full overflow-hidden border border-black/15"
                    >
                      {pinPhotoSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pinPhotoSrc}
                          alt={`Pratinjau pin dari pose ${safePinSlot + 1}`}
                          style={{
                            transform: `translate(${pinOffsetX * 0.35}%, ${pinOffsetY * 0.35}%) scale(${pinZoom})`,
                          }}
                          className="w-full h-full object-cover select-none pointer-events-none transition-transform duration-100"
                        />
                      )}
                      {/* Zona aman cetak pin */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-3 rounded-full border border-dashed border-white/80 pointer-events-none"
                      />
                      {/* Kilau glossy / satin matte */}
                      {pinFinish === 'glossy' ? (
                        <div
                          aria-hidden="true"
                          style={{
                            background:
                              'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 56%)',
                          }}
                          className="absolute inset-0 pointer-events-none"
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-white/6 pointer-events-none"
                        />
                      )}
                    </div>
                  </div>
                  <span className="absolute -bottom-3 px-3 py-1 rounded-full bg-[#141414] text-white text-xs font-semibold">
                    Diameter {pinSize}
                  </span>
                </div>

                {/* Pengaturan Crop Lingkaran Pin */}
                <div className="w-full max-w-sm mt-3 bg-[var(--surface)] border border-[var(--line)] rounded-[16px] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink)]">
                      Atur Posisi Wajah di Lingkaran Pin
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPinZoom(1.08);
                        setPinOffsetX(0);
                        setPinOffsetY(0);
                      }}
                      className="min-h-[44px] px-2 text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] underline underline-offset-4"
                    >
                      Atur Ulang
                    </button>
                  </div>

                  <label className="flex flex-col gap-1 text-xs text-[var(--mute)]">
                    <span className="flex justify-between">
                      <span>Perbesar</span>
                      <span className="font-semibold text-[var(--ink)]">{pinZoom.toFixed(2)}x</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.02}
                      value={pinZoom}
                      onChange={(e) => setPinZoom(Number(e.target.value))}
                      className="w-full accent-[#141414] min-h-[32px]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1 text-xs text-[var(--mute)]">
                      <span>Geser Kiri / Kanan</span>
                      <input
                        type="range"
                        min={-80}
                        max={80}
                        step={2}
                        value={pinOffsetX}
                        onChange={(e) => setPinOffsetX(Number(e.target.value))}
                        className="w-full accent-[#141414] min-h-[32px]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-[var(--mute)]">
                      <span>Geser Atas / Bawah</span>
                      <input
                        type="range"
                        min={-80}
                        max={80}
                        step={2}
                        value={pinOffsetY}
                        onChange={(e) => setPinOffsetY(Number(e.target.value))}
                        className="w-full accent-[#141414] min-h-[32px]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : rendering || !previewUrl ? (
              <p className="text-sm text-[var(--mute)]">Menyusun pratinjau resolusi tinggi...</p>
            ) : (
              <div className="relative flex flex-col items-center">
                <div
                  className={`relative overflow-hidden transition-all ${
                    printMode === 'sticker'
                      ? 'rounded-[18px] p-2 bg-white border-2 border-dashed border-[#141414]/35'
                      : 'rounded-[8px] border border-black/15'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Pratinjau hasil photobooth"
                    className="max-h-[460px] w-auto object-contain block"
                  />
                  {activeFinish === 'glossy' && (
                    <div
                      aria-hidden="true"
                      style={{
                        background:
                          'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 42%)',
                      }}
                      className="absolute inset-0 pointer-events-none"
                    />
                  )}
                </div>
                {printMode === 'sticker' && (
                  <p className="mt-3 text-xs font-medium text-[var(--mute)] text-center">
                    Garis putus-putus menandakan tepi potongan{' '}
                    {layout === 'single' ? 'stiker die-cut' : 'stiker kiss-cut'} berbingkai putih.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Kustomisasi Bingkai & Teks Bawah (khusus frame bawaan) atau Info Frame Admin */}
          {printMode !== 'pin' && customFrame && (
            <div className="mt-5 pt-4 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mute)]">
              <span>
                Frame aktif: <strong className="text-[var(--ink)]">{customFrame.name}</strong>{' '}
                ({customSpec?.label})
              </span>
              {customFrame.isTwinStrip && (
                <span className="px-2.5 py-1 rounded-full bg-[#FFE066] text-[#141414] font-semibold">
                  Duplikasi Twin Strip Aktif
                </span>
              )}
            </div>
          )}

          {printMode !== 'pin' && !customFrame && (
            <div className="mt-5 pt-5 border-t border-[var(--line)] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2.5">
                  Tema Bingkai
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {FRAME_THEMES.map((t) => {
                    const active = frameTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onChangeFrameTheme(t.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-3 py-2 rounded-[12px] border text-left flex items-center gap-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#141414] bg-[#FFE066] text-[#141414]'
                            : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#141414]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={
                            t.id === 'checkerboard'
                              ? {
                                  backgroundImage:
                                    'repeating-conic-gradient(#141414 0% 25%, #F4F1EA 0% 50%)',
                                  backgroundSize: '8px 8px',
                                }
                              : { backgroundColor: t.swatchBg }
                          }
                          className="w-5 h-5 rounded-full border border-black/25 shrink-0"
                        />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="result-caption"
                    className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]"
                  >
                    Teks Bawah (Opsional)
                  </label>
                  <span className="text-[11px] text-[var(--mute)]">{caption.length}/24</span>
                </div>
                <input
                  id="result-caption"
                  type="text"
                  maxLength={24}
                  value={caption}
                  onChange={(e) => onChangeCaption(e.target.value.slice(0, 24))}
                  placeholder="Contoh: Surabaya, Juni 2026"
                  className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[#141414]"
                />
                <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-xs font-medium text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={showDate}
                    onChange={(e) => onChangeShowDate(e.target.checked)}
                    className="w-4 h-4 accent-[#141414]"
                  />
                  <span>Tampilkan stempel tanggal otomatis</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Kontrol Ulangi Pose Tertentu / Semua */}
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
              Ulangi Pose Tertentu
            </p>
            <button
              type="button"
              onClick={onRetakeAll}
              disabled={busyAction !== null}
              className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Ulangi Semua Foto
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {photos.map((src, idx) => (
              <div
                key={idx}
                className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-2 flex flex-col gap-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`Pose ${idx + 1}`}
                  className="w-full aspect-[4/3] object-cover rounded-[8px] border border-[var(--line)]"
                />
                <button
                  type="button"
                  onClick={() => onRetakeSlot(idx)}
                  disabled={busyAction !== null}
                  className="w-full min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)]"
                >
                  Ulangi Pose {idx + 1}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KOLOM KANAN: Panel Pilihan Bentuk Cetak & Aksi Pesan */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[24px] p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
              Pesan Cetak Fisik
            </p>
            <h2 className="font-heading font-bold text-2xl text-[var(--ink)] tracking-[-0.03em] mt-0.5">
              Pilih Bentuk Cetak
            </h2>
          </div>

          {/* 3 Opsi Produk Cetak */}
          <div role="radiogroup" aria-label="Bentuk cetak hasil photobooth" className="grid grid-cols-1 gap-2.5">
            {[
              {
                id: 'paper' as PrintMode,
                title: 'Cetak Kertas Photobooth',
                desc: `${layoutOpt.paperSizeLabel}, kertas foto tebal`,
                price: formatPrice(layoutOpt.paperBasePrice),
                icon: FileImage,
              },
              {
                id: 'sticker' as PrintMode,
                title: 'Jadikan Stiker',
                desc:
                  layout === 'single'
                    ? 'Potongan die-cut vinyl tahan air'
                    : 'Potongan kiss-cut atau lembar stiker A6',
                price: `Mulai ${formatPrice(STICKER_SIZES[0].price)}`,
                icon: Sticker,
              },
              {
                id: 'pin' as PrintMode,
                title: 'Jadikan Pin Bundar',
                desc: 'Button badge logam 44 mm atau 58 mm',
                price: `Mulai ${formatPrice(PIN_SIZES[0].price)}`,
                icon: CircleDot,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = printMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setPrintMode(opt.id);
                    setAddedToCart(false);
                    setNotice(null);
                  }}
                  className={`w-full min-h-[60px] p-3.5 rounded-[16px] border text-left flex items-center gap-3.5 transition-colors ${
                    active
                      ? 'bg-[#141414] text-white border-[#141414]'
                      : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#FFE066] text-[#141414]' : 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-tight">{opt.title}</p>
                    <p
                      className={`text-xs mt-0.5 ${
                        active ? 'text-[#D4D0C8]' : 'text-[var(--mute)]'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      active ? 'text-[#FFE066]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {opt.price}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detail Opsi Sesuai Bentuk Cetak */}
          {printMode === 'paper' && (
            <div className="flex flex-col gap-4 pt-4 border-t border-[var(--line)]">
              <div className="flex items-center justify-between text-sm bg-[var(--paper)] border border-[var(--line)] rounded-[14px] px-4 py-3">
                <span className="text-[var(--mute)]">Ukuran Cetak</span>
                <span className="font-semibold text-[var(--ink)]">{layoutOpt.paperSizeLabel}</span>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                  Finishing Kertas
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {PAPER_FINISHES.map((fin) => {
                    const active = paperFinish === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => setPaperFinish(fin.id)}
                        className={`min-h-[48px] px-3 py-2 rounded-[12px] border text-left transition-colors ${
                          active
                            ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                            : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{fin.label}</p>
                        <p className="text-[11px] opacity-80">
                          {fin.extraPrice > 0 ? `+${formatPrice(fin.extraPrice)}` : 'Termasuk'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {printMode === 'sticker' && (
            <div className="flex flex-col gap-4 pt-4 border-t border-[var(--line)]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                  Ukuran Stiker
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {STICKER_SIZES.map((sz) => {
                    const active = stickerSize === sz.id;
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setStickerSize(sz.id)}
                        className={`min-h-[52px] px-2.5 py-2 rounded-[12px] border text-left transition-colors ${
                          active
                            ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                            : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{sz.label}</p>
                        <p className="text-[11px] opacity-80">{formatPrice(sz.price)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                  Bahan Stiker
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {STICKER_FINISHES.map((fin) => {
                    const active = stickerFinish === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => setStickerFinish(fin.id)}
                        className={`min-h-[48px] px-3 py-2 rounded-[12px] border text-left transition-colors ${
                          active
                            ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                            : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{fin.label}</p>
                        <p className="text-[11px] opacity-80">
                          {fin.extraPrice > 0 ? `+${formatPrice(fin.extraPrice)}` : 'Termasuk'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {printMode === 'pin' && (
            <div className="flex flex-col gap-4 pt-4 border-t border-[var(--line)]">
              {/* Catatan pintar untuk multi-pose -> pilih 1 slot */}
              {photos.length > 1 && (
                <div className="rounded-[14px] border border-[#141414]/20 bg-[#FFE066]/45 p-3.5">
                  <p className="text-xs font-semibold text-[#141414] mb-2">
                    Layout Anda memiliki {photos.length} pose. Pilih 1 pose yang ingin dicetak pada pin bundar:
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {photos.map((src, idx) => {
                      const active = safePinSlot === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPinSlotIndex(idx)}
                          aria-pressed={active}
                          className={`min-h-[44px] rounded-[10px] overflow-hidden border-2 p-0.5 bg-white transition-colors ${
                            active ? 'border-[#141414]' : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt={`Pilih pose ${idx + 1} untuk pin`}
                            className="w-full aspect-square object-cover rounded-[6px]"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                  Diameter Pin
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {PIN_SIZES.map((sz) => {
                    const active = pinSize === sz.id;
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        onClick={() => setPinSize(sz.id)}
                        className={`min-h-[56px] px-3 py-2 rounded-[12px] border text-left transition-colors ${
                          active
                            ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                            : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{sz.label}</p>
                        <p className="text-[11px] opacity-80">{formatPrice(sz.price)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2">
                  Finishing Pin
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {PIN_FINISHES.map((fin) => {
                    const active = pinFinish === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => setPinFinish(fin.id)}
                        className={`min-h-[48px] px-3 py-2 rounded-[12px] border text-left transition-colors ${
                          active
                            ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                            : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{fin.label}</p>
                        <p className="text-[11px] opacity-80">
                          {fin.extraPrice > 0 ? `+${formatPrice(fin.extraPrice)}` : 'Termasuk'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Jumlah & Harga Dinamis */}
          <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Kurangi jumlah cetak"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="min-w-[44px] min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#141414] inline-flex items-center justify-center"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-9 text-center font-heading font-bold text-base text-[var(--ink)]">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Tambah jumlah cetak"
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                className="min-w-[44px] min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#141414] inline-flex items-center justify-center"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="text-right">
              <p className="text-[11px] text-[var(--mute)]">
                {formatPrice(unitPrice)} / pcs
              </p>
              <p className="font-heading font-bold text-2xl text-[var(--ink)] tracking-[-0.03em]">
                {formatPrice(unitPrice * quantity)}
              </p>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#141414] bg-[#F3DCDC] border border-[#141414]/20 rounded-[12px] px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
          {notice && (
            <div
              role="status"
              className="text-xs font-medium text-[#141414] bg-[#DCEEE5] border border-[#141414]/20 rounded-[12px] px-3.5 py-2.5 flex flex-col gap-2"
            >
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                {notice}
              </span>
              {addedToCart && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href="/cart"
                    className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-full bg-[#141414] text-white text-xs font-semibold"
                  >
                    Lihat Keranjang
                  </Link>
                  <Link
                    href="/checkout"
                    className="inline-flex items-center justify-center min-h-[44px] px-3.5 rounded-full bg-[#FBFAF6] text-[#141414] border border-[#141414] text-xs font-semibold"
                  >
                    Lanjut Checkout
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Tombol Aksi Utama */}
          <div className="flex flex-col gap-2.5">
            <Button
              variant="primary"
              size="lg"
              className="w-full gap-2"
              onClick={() => void handleAddToCart()}
              disabled={busyAction !== null}
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              {busyAction === 'cart' ? 'Mengunggah & Menyimpan...' : 'Tambah ke Keranjang'}
            </Button>

            <Button
              variant="secondary"
              size="md"
              className="w-full gap-2"
              onClick={() => void handleOpenInStudio()}
              disabled={busyAction !== null}
            >
              <Paintbrush className="w-4 h-4" aria-hidden="true" />
              {busyAction === 'studio' ? 'Membuka Studio...' : 'Buka di Design Studio'}
            </Button>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={busyAction !== null}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                {busyAction === 'download' ? 'Menyiapkan...' : 'Unduh Hasil Foto'}
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                disabled={busyAction !== null}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                Bagikan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
