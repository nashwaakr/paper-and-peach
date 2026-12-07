'use client';
import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { CameraPreview } from '@/components/photobooth/CameraPreview';
import { PhotoResult } from '@/components/photobooth/PhotoResult';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import {
  FRAME_THEMES,
  PHOTO_FILTERS,
  PHOTO_LAYOUTS,
  getLayoutOption,
  type FrameThemeId,
  type PhotoLayout,
  type SingleAspect,
} from '@/lib/photoboothConfig';
import {
  frameLayoutToPricingLayout,
  getFrameLayoutSpec,
  getUniquePoseCount,
  type PhotoboothFrame,
} from '@/types/photoboothFrame';

function LayoutWireframeIcon({ layout }: { layout: PhotoLayout }) {
  if (layout === 'single') {
    return (
      <span
        aria-hidden="true"
        className="w-7 h-9 rounded-[4px] border border-current p-1 flex flex-col justify-between shrink-0"
      >
        <span className="w-full flex-1 rounded-[2px] bg-current opacity-25" />
        <span className="h-1 w-2/3 mt-1 rounded-full bg-current opacity-40" />
      </span>
    );
  }
  if (layout === 'strip-3') {
    return (
      <span
        aria-hidden="true"
        className="w-6 h-9 rounded-[4px] border border-current p-0.5 flex flex-col gap-0.5 shrink-0"
      >
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
      </span>
    );
  }
  if (layout === 'strip-4') {
    return (
      <span
        aria-hidden="true"
        className="w-6 h-9 rounded-[4px] border border-current p-0.5 flex flex-col gap-0.5 shrink-0"
      >
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
        <span className="w-full flex-1 rounded-[1px] bg-current opacity-25" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="w-8 h-9 rounded-[4px] border border-current p-1 grid grid-cols-2 gap-0.5 shrink-0"
    >
      <span className="rounded-[1px] bg-current opacity-25" />
      <span className="rounded-[1px] bg-current opacity-25" />
      <span className="rounded-[1px] bg-current opacity-25" />
      <span className="rounded-[1px] bg-current opacity-25" />
    </span>
  );
}

export default function PhotoboothPage() {
  const [adminFrames, setAdminFrames] = useState<PhotoboothFrame[]>([]);
  const [loadingFrames, setLoadingFrames] = useState<boolean>(true);
  const [selectedCustomFrameId, setSelectedCustomFrameId] = useState<string | null>(null);

  const [selectedLayout, setSelectedLayout] = useState<PhotoLayout>('strip-4');
  const [singleAspect, setSingleAspect] = useState<SingleAspect>('3:4');
  const [frameTheme, setFrameTheme] = useState<FrameThemeId>('warm-paper');
  const [selectedFilterId, setSelectedFilterId] = useState<string>(PHOTO_FILTERS[0].id);
  const [caption, setCaption] = useState<string>('');
  const [showDate, setShowDate] = useState<boolean>(true);

  const [photos, setPhotos] = useState<(string | null)[]>([null, null, null, null]);
  const [retakeSlotIndex, setRetakeSlotIndex] = useState<number | null>(null);

  // Muat daftar frame aktif dari Supabase + sinkronisasi Realtime
  useEffect(() => {
    let active = true;

    const loadFrames = async () => {
      try {
        const res = await fetch('/api/photobooth-frames?active=1', { cache: 'no-store' });
        const data = (await res.json()) as { frames?: PhotoboothFrame[] };
        if (active && Array.isArray(data.frames)) {
          setAdminFrames(data.frames);
        }
      } catch {
        // Fallback ke Default Warm Paper tetap berfungsi
      } finally {
        if (active) setLoadingFrames(false);
      }
    };

    void loadFrames();

    let cleanup: (() => void) | null = null;
    if (getSupabaseEnv().isConfigured) {
      try {
        const supabase = createBrowserSupabaseClient();
        const channel = supabase
          .channel('photobooth-frames-live')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'photobooth_frames' },
            () => {
              void loadFrames();
            }
          )
          .subscribe();
        cleanup = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        // Abaikan bila realtime tidak tersedia
      }
    }

    return () => {
      active = false;
      cleanup?.();
    };
  }, []);

  const activeCustomFrame =
    adminFrames.find((f) => f.id === selectedCustomFrameId) ?? null;

  const selectedFilter =
    PHOTO_FILTERS.find((f) => f.id === selectedFilterId) ?? PHOTO_FILTERS[0];
  const layoutOpt = getLayoutOption(selectedLayout);

  const expectedPoses = activeCustomFrame
    ? getUniquePoseCount(activeCustomFrame)
    : layoutOpt.poses;

  const effectiveLayout: PhotoLayout = activeCustomFrame
    ? frameLayoutToPricingLayout(activeCustomFrame.layoutType)
    : selectedLayout;

  const allCaptured = photos.length === expectedPoses && photos.every((p) => p !== null);
  const showResultView = allCaptured && retakeSlotIndex === null;

  const firstEmptyIndex = photos.findIndex((p) => p === null);
  const targetSlotIndex =
    retakeSlotIndex !== null
      ? retakeSlotIndex
      : firstEmptyIndex === -1
        ? 0
        : firstEmptyIndex;

  const handleSelectDefaultFrame = () => {
    setSelectedCustomFrameId(null);
    setPhotos(Array.from({ length: layoutOpt.poses }, () => null));
    setRetakeSlotIndex(null);
  };

  const handleSelectCustomFrame = (frame: PhotoboothFrame) => {
    const poses = getUniquePoseCount(frame);
    setSelectedCustomFrameId(frame.id);
    setPhotos(Array.from({ length: poses }, () => null));
    setRetakeSlotIndex(null);
  };

  const handleSelectLayout = (nextLayout: PhotoLayout) => {
    const nextPoses = getLayoutOption(nextLayout).poses;
    setSelectedCustomFrameId(null);
    setSelectedLayout(nextLayout);
    setPhotos(Array.from({ length: nextPoses }, () => null));
    setRetakeSlotIndex(null);
  };

  const handleCaptureSlot = (slotIndex: number, imageSrc: string) => {
    setPhotos((prev) => {
      const next = [...prev];
      next[slotIndex] = imageSrc;
      return next;
    });
    if (retakeSlotIndex === slotIndex) {
      setRetakeSlotIndex(null);
    }
  };

  const handleRetakeSlot = (slotIndex: number) => {
    setPhotos((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setRetakeSlotIndex(slotIndex);
  };

  const handleResetAll = () => {
    setPhotos(Array.from({ length: expectedPoses }, () => null));
    setRetakeSlotIndex(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header Editorial */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-8 border-b border-[var(--line)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mute)] mb-1.5">
            Studio Foto Langsung
          </p>
          <h1 className="font-heading font-bold text-3xl sm:text-5xl text-[var(--ink)] tracking-[-0.04em] leading-[1.02]">
            Photobooth
          </h1>
          <p className="text-sm sm:text-base text-[var(--mute)] mt-2 max-w-xl">
            Pilih frame ilustrasi koleksi Paper and Peach atau bingkai minimalis bawaan, ambil pose berurutan dari browser, lalu cetak sebagai kertas photobooth, stiker, atau pin.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--mute)] w-fit">
          <ShieldCheck className="w-4 h-4 text-[var(--ink)] shrink-0" aria-hidden="true" />
          <span>Diproses di perangkat Anda. Diunggah hanya saat Anda memesan cetak.</span>
        </div>
      </header>

      {showResultView ? (
        <PhotoResult
          photos={photos.filter((p): p is string => p !== null)}
          layout={effectiveLayout}
          singleAspect={singleAspect}
          frameTheme={frameTheme}
          customFrame={activeCustomFrame}
          caption={caption}
          showDate={showDate}
          onChangeFrameTheme={setFrameTheme}
          onChangeCaption={setCaption}
          onChangeShowDate={setShowDate}
          onRetakeSlot={handleRetakeSlot}
          onRetakeAll={handleResetAll}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* KIRI (~58%): Kamera Live + Slot Pose */}
          <div className="lg:col-span-7">
            <CameraPreview
              filter={selectedFilter.css}
              layout={effectiveLayout}
              singleAspect={singleAspect}
              frameTheme={frameTheme}
              customFrame={activeCustomFrame}
              caption={caption}
              showDate={showDate}
              photos={photos}
              targetSlotIndex={targetSlotIndex}
              retakeOnlySingleSlot={retakeSlotIndex !== null}
              onCaptureSlot={handleCaptureSlot}
              onRetakeSlot={handleRetakeSlot}
              onResetAll={handleResetAll}
            />
          </div>

          {/* KANAN (~42%): Pemilih Frame Koleksi Admin + Default, Layout & Filter */}
          <aside className="lg:col-span-5 flex flex-col gap-5">
            {/* 1. Koleksi Frame (Supabase + Default Warm Paper) */}
            <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="font-heading font-bold text-base text-[var(--ink)] tracking-[-0.02em]">
                  1. Pilih Frame Photobooth
                </h2>
                <span className="text-xs text-[var(--mute)]">
                  {loadingFrames ? 'Memuat...' : `${adminFrames.length + 1} pilihan`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 max-h-[320px] overflow-y-auto pr-0.5">
                {/* Frame bawaan selalu tersedia sebagai fallback */}
                <button
                  type="button"
                  onClick={handleSelectDefaultFrame}
                  aria-pressed={activeCustomFrame === null}
                  className={`min-h-[84px] p-2.5 rounded-[14px] border text-left flex items-center gap-2.5 transition-colors ${
                    activeCustomFrame === null
                      ? 'bg-[#141414] text-white border-[#141414]'
                      : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="w-11 h-14 rounded-[6px] bg-[#F4F1EA] border border-black/20 p-1 flex flex-col gap-0.5 shrink-0"
                  >
                    <span className="w-full flex-1 bg-[#141414]/15 rounded-[2px]" />
                    <span className="w-full flex-1 bg-[#141414]/15 rounded-[2px]" />
                    <span className="w-2/3 h-1 bg-[#141414]/50 rounded-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">Kertas Hangat</p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        activeCustomFrame === null ? 'text-[#D4D0C8]' : 'text-[var(--mute)]'
                      }`}
                    >
                      Frame bawaan minimalis
                    </p>
                  </div>
                </button>

                {/* Frame ilustrasi PNG transparan buatan Admin dari Supabase */}
                {adminFrames.map((frame) => {
                  const active = activeCustomFrame?.id === frame.id;
                  const poses = getUniquePoseCount(frame);
                  const spec = getFrameLayoutSpec(frame.layoutType);
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => handleSelectCustomFrame(frame)}
                      aria-pressed={active}
                      className={`min-h-[84px] p-2.5 rounded-[14px] border text-left flex items-center gap-2.5 transition-colors ${
                        active
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                      }`}
                    >
                      <div className="w-11 h-14 rounded-[6px] bg-white border border-black/15 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={frame.frameImageUrl}
                          alt={frame.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold leading-tight line-clamp-2">
                          {frame.name}
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            active ? 'text-[#FFE066]' : 'text-[var(--mute)]'
                          }`}
                        >
                          {poses} pose · {frame.isTwinStrip ? 'Twin' : spec.label}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Pengaturan Layout & Tema (Khusus saat menggunakan Frame Bawaan) */}
            {activeCustomFrame === null && (
              <>
                <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5">
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <h2 className="font-heading font-bold text-base text-[var(--ink)] tracking-[-0.02em]">
                      2. Susunan Pose
                    </h2>
                    <span className="text-xs text-[var(--mute)]">{layoutOpt.poses} pose</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {PHOTO_LAYOUTS.map((opt) => {
                      const active = selectedLayout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectLayout(opt.id)}
                          aria-pressed={active}
                          className={`min-h-[64px] p-3 rounded-[14px] border text-left flex items-center gap-3 transition-colors ${
                            active
                              ? 'bg-[#141414] text-white border-[#141414]'
                              : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                          }`}
                        >
                          <LayoutWireframeIcon layout={opt.id} />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                            <p
                              className={`text-[11px] mt-0.5 leading-snug ${
                                active ? 'text-[#D4D0C8]' : 'text-[var(--mute)]'
                              }`}
                            >
                              {opt.summary}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedLayout === 'single' && (
                    <div className="mt-3.5 pt-3.5 border-t border-[var(--line)] flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-[var(--mute)]">
                        Rasio Foto Tunggal
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        {(['3:4', '1:1'] as SingleAspect[]).map((ratio) => {
                          const active = singleAspect === ratio;
                          return (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() => setSingleAspect(ratio)}
                              aria-pressed={active}
                              className={`min-h-[44px] min-w-[54px] px-3 rounded-full text-xs font-semibold border transition-colors ${
                                active
                                  ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                                  : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                              }`}
                            >
                              {ratio}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>

                <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5 flex flex-col gap-4">
                  <h2 className="font-heading font-bold text-base text-[var(--ink)] tracking-[-0.02em]">
                    3. Warna Bingkai & Teks Bawah
                  </h2>

                  <div className="grid grid-cols-2 gap-2.5">
                    {FRAME_THEMES.map((t) => {
                      const active = frameTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setFrameTheme(t.id)}
                          aria-pressed={active}
                          className={`min-h-[52px] px-3 py-2.5 rounded-[14px] border text-left flex items-center gap-2.5 transition-colors ${
                            active
                              ? 'bg-[#FFE066] text-[#141414] border-[#141414]'
                              : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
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
                            className="w-6 h-6 rounded-full border border-black/25 shrink-0"
                          />
                          <span className="text-xs font-semibold leading-tight">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-[var(--line)] flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="booth-caption"
                        className="text-xs font-semibold text-[var(--ink)]"
                      >
                        Teks Bawah Bingkai (Opsional)
                      </label>
                      <span className="text-[11px] text-[var(--mute)]">{caption.length}/24</span>
                    </div>
                    <input
                      id="booth-caption"
                      type="text"
                      maxLength={24}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value.slice(0, 24))}
                      placeholder="Contoh: Kenangan Wisuda 2026"
                      className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[#141414]"
                    />
                    <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-xs font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={showDate}
                        onChange={(e) => setShowDate(e.target.checked)}
                        className="w-4 h-4 accent-[#141414]"
                      />
                      <span>Tampilkan stempel tanggal otomatis</span>
                    </label>
                  </div>
                </section>
              </>
            )}

            {/* Filter Warna */}
            <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-5">
              <h2 className="font-heading font-bold text-base text-[var(--ink)] tracking-[-0.02em] mb-3.5">
                {activeCustomFrame ? '2. Filter Warna' : '4. Filter Warna'}
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
                {PHOTO_FILTERS.map((f) => {
                  const active = selectedFilterId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFilterId(f.id)}
                      aria-pressed={active}
                      className={`min-h-[48px] px-3 py-2 rounded-[14px] border flex items-center gap-2.5 text-left transition-colors ${
                        active
                          ? 'bg-[#141414] text-white border-[#141414]'
                          : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ background: f.swatchGradient }}
                        className="w-6 h-6 rounded-full border border-white/50 shrink-0"
                      />
                      <span className="text-xs font-semibold">{f.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
