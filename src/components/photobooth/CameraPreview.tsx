'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal,
  ImagePlus,
  RotateCcw,
  Square,
  SwitchCamera,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCamera } from '@/hooks/useCamera';
import {
  formatIndonesianDateStamp,
  getFrameTheme,
  type FrameThemeId,
  type PhotoLayout,
  type SingleAspect,
} from '@/lib/photoboothConfig';
import type { PhotoboothFrame } from '@/types/photoboothFrame';
import { Button } from '@/components/ui/Button';

interface CameraPreviewProps {
  filter: string;
  layout: PhotoLayout;
  singleAspect: SingleAspect;
  frameTheme: FrameThemeId;
  customFrame?: PhotoboothFrame | null;
  caption: string;
  showDate: boolean;
  photos: (string | null)[];
  targetSlotIndex: number;
  retakeOnlySingleSlot: boolean;
  onCaptureSlot: (slotIndex: number, imageSrc: string) => void;
  onRetakeSlot: (slotIndex: number) => void;
  onResetAll: () => void;
}

function playShutterClick() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.075);
    setTimeout(() => {
      void ctx.close();
    }, 150);
  } catch {
    // Abaikan bila Web Audio diblokir browser
  }
}

export function CameraPreview({
  filter,
  layout,
  singleAspect,
  frameTheme,
  customFrame = null,
  caption,
  showDate,
  photos,
  targetSlotIndex,
  retakeOnlySingleSlot,
  onCaptureSlot,
  onRetakeSlot,
  onResetAll,
}: CameraPreviewProps) {
  const { videoRef, stream, error, isFacingUser, startCamera, toggleCamera } = useCamera();
  const [mirrorOverride, setMirrorOverride] = useState<boolean | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [intermission, setIntermission] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const [flash, setFlash] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const timersRef = useRef<number[]>([]);
  const photosRef = useRef(photos);
  const filterRef = useRef(filter);
  const mirrorRef = useRef(true);
  const soundRef = useRef(soundEnabled);

  const mirror = mirrorOverride ?? isFacingUser;
  const theme = getFrameTheme(frameTheme);
  const totalPoses = photos.length;
  const filledCount = photos.filter(Boolean).length;
  const dateLabel = showDate ? formatIndonesianDateStamp() : '';

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  useEffect(() => {
    mirrorRef.current = mirror;
  }, [mirror]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void startCamera();
    }, 0);
    return () => {
      window.clearTimeout(t);
    };
  }, [startCamera]);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  const stopSession = useCallback(() => {
    clearAllTimers();
    setSessionActive(false);
    setCountdown(null);
    setIntermission(false);
  }, [clearAllTimers]);

  const captureFrameFromVideo = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;

    setFlash(true);
    const flashTimer = window.setTimeout(() => setFlash(false), 160);
    timersRef.current.push(flashTimer);

    if (soundRef.current) {
      playShutterClick();
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const activeFilter = filterRef.current;
    ctx.filter = activeFilter && activeFilter !== 'none' ? activeFilter : 'none';

    if (mirrorRef.current) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  }, [videoRef]);

  const runSlotCapture = (startSlotIndex: number, continueRemaining: boolean) => {
    const step = (slotIndex: number) => {
      clearAllTimers();
      setSessionActive(true);
      setIntermission(false);
      setCountdown(3);

      const t1 = window.setTimeout(() => setCountdown(2), 1000);
      const t2 = window.setTimeout(() => setCountdown(1), 2000);
      const t3 = window.setTimeout(() => {
        setCountdown(null);
        const shot = captureFrameFromVideo();
        if (!shot) {
          setSessionActive(false);
          return;
        }

        const nextSnapshot = [...photosRef.current];
        nextSnapshot[slotIndex] = shot;
        photosRef.current = nextSnapshot;
        onCaptureSlot(slotIndex, shot);

        if (!continueRemaining) {
          setSessionActive(false);
          return;
        }

        const nextEmptyIndex = nextSnapshot.findIndex((p) => p === null);
        if (nextEmptyIndex === -1) {
          setSessionActive(false);
          return;
        }

        setIntermission(true);
        const tNext = window.setTimeout(() => {
          step(nextEmptyIndex);
        }, 900);
        timersRef.current.push(tNext);
      }, 3000);

      timersRef.current.push(t1, t2, t3);
    };

    step(startSlotIndex);
  };

  const handleStartCapture = () => {
    if (!stream || sessionActive) return;
    runSlotCapture(targetSlotIndex, !retakeOnlySingleSlot);
  };

  const handleSwitchCamera = () => {
    setMirrorOverride(null);
    toggleCamera();
  };

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.filter = filter && filter !== 'none' ? filter : 'none';
        ctx.drawImage(img, 0, 0);
        onCaptureSlot(targetSlotIndex, canvas.toDataURL('image/png'));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const viewportAspectClass =
    layout === 'single'
      ? singleAspect === '1:1'
        ? 'aspect-square max-w-[460px] mx-auto'
        : 'aspect-[3/4] max-w-[420px] mx-auto'
      : layout === 'grid-4'
        ? 'aspect-square max-w-[460px] mx-auto'
        : 'aspect-[4/3] max-w-[540px] mx-auto';

  const frameWrapperStyle: React.CSSProperties = customFrame
    ? {
        backgroundColor: '#FBFAF6',
        borderColor: 'rgba(20, 20, 20, 0.12)',
      }
    : frameTheme === 'checkerboard'
      ? {
          backgroundColor: theme.bg,
          backgroundImage:
            'repeating-conic-gradient(#141414 0% 25%, #F4F1EA 0% 50%)',
          backgroundSize: '18px 18px',
          padding: '12px',
        }
      : {
          backgroundColor: theme.bg,
          borderColor: theme.border,
        };

  const activeText = customFrame ? '#141414' : theme.text;
  const activeSubText = customFrame ? '#5C5953' : theme.subText;
  const activeBorder = customFrame ? 'rgba(20, 20, 20, 0.12)' : theme.border;

  return (
    <div className="flex flex-col gap-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleGalleryUpload}
      />

      {/* Live Frame Container (Preview bingkai langsung sebelum memotret) */}
      <div
        style={frameWrapperStyle}
        className="w-full rounded-[24px] border border-[var(--line)] p-4 sm:p-5 transition-colors"
      >
        <div
          style={{
            backgroundColor: customFrame ? '#FBFAF6' : theme.bg,
            borderColor: activeBorder,
          }}
          className={`rounded-[16px] ${!customFrame && frameTheme === 'checkerboard' ? 'p-3.5 border' : ''}`}
        >
          {/* Baris progres pose di atas kamera */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span
              style={{ color: activeText }}
              className="text-xs font-semibold uppercase tracking-[0.06em]"
            >
              Foto {Math.min(targetSlotIndex + 1, totalPoses)} dari {totalPoses}
              {customFrame ? ` · ${customFrame.name}` : ''}
            </span>
            <span
              style={{ color: activeSubText }}
              className="text-xs font-medium"
            >
              {retakeOnlySingleSlot
                ? `Mengulang pose ${targetSlotIndex + 1}`
                : customFrame?.isTwinStrip
                  ? 'Otomatis diduplikasi ke 2 kolom strip'
                  : totalPoses > 1
                    ? 'Mode beruntun otomatis 3 detik'
                    : 'Mode foto tunggal'}
            </span>
          </div>

          {/* Area Viewport Kamera */}
          {error ? (
            <div
              className={`w-full ${viewportAspectClass} bg-[var(--paper)] rounded-[14px] border border-[var(--line)] flex flex-col items-center justify-center p-6 text-center`}
            >
              <div className="w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center mb-3">
                <Camera className="w-6 h-6 text-[var(--ink)]" aria-hidden="true" />
              </div>
              <h2 className="font-heading font-bold text-lg text-[var(--ink)] mb-1.5">
                Akses Kamera Diperlukan
              </h2>
              <p className="text-sm text-[var(--mute)] max-w-sm mb-5 leading-relaxed">
                {error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button variant="primary" size="sm" onClick={() => void startCamera()}>
                  Coba Aktifkan Kamera
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  Unggah dari Galeri
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={`relative w-full ${viewportAspectClass} bg-[#141414] rounded-[14px] overflow-hidden border border-black/15`}
            >
              {flash && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-white z-40 opacity-85 transition-opacity duration-150"
                />
              )}

              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                style={{
                  transform: mirror ? 'scaleX(-1)' : 'scaleX(1)',
                  filter: filter,
                }}
              />

              {/* Hitung mundur 3 detik */}
              {countdown !== null && (
                <div
                  aria-live="assertive"
                  className="absolute inset-0 flex flex-col items-center justify-center z-30 bg-black/35"
                >
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFE066] text-[#141414] border-2 border-[#141414] flex items-center justify-center transition-transform duration-200">
                    <span className="font-heading font-bold text-5xl sm:text-6xl leading-none">
                      {countdown}
                    </span>
                  </div>
                  <span className="mt-3 px-3 py-1 rounded-full bg-[#141414] text-white text-xs font-medium">
                    Pose {targetSlotIndex + 1} dari {totalPoses}
                  </span>
                </div>
              )}

              {/* Jeda antar pose */}
              {intermission && countdown === null && (
                <div
                  aria-live="polite"
                  className="absolute inset-0 flex items-center justify-center z-30 bg-black/30"
                >
                  <span className="px-4 py-2 rounded-full bg-[#FBFAF6] text-[#141414] text-sm font-semibold border border-[#141414]">
                    Siapkan pose berikutnya...
                  </span>
                </div>
              )}

              {/* Indikator status kamera belum siap */}
              {!stream && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#141414]/80 text-white text-sm">
                  Menyiapkan kamera...
                </div>
              )}
            </div>
          )}

          {/* Footer Bingkai Live Preview */}
          {customFrame ? (
            <div
              style={{ borderColor: activeBorder }}
              className="mt-3.5 pt-3 border-t flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-12 rounded-[6px] border border-[var(--line)] bg-[var(--paper)] p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={customFrame.frameImageUrl}
                    alt={customFrame.name}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-heading font-bold text-sm text-[var(--ink)] truncate">
                    {customFrame.name}
                  </p>
                  <p className="text-[11px] text-[var(--mute)] truncate">
                    Frame PNG terpasang otomatis di lapisan atas setelah sesi selesai
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-[var(--mute)] shrink-0">
                {customFrame.canvasWidth}x{customFrame.canvasHeight}
              </span>
            </div>
          ) : (
            <div
              style={{ borderColor: theme.border }}
              className="mt-3.5 pt-3 border-t flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p
                  style={{ color: theme.text }}
                  className="font-heading font-bold text-sm tracking-[-0.03em] truncate"
                >
                  Paper and Peach
                </p>
                <p
                  style={{ color: theme.subText }}
                  className="text-[11px] font-medium truncate"
                >
                  {caption.trim() || 'PHOTOBOOTH STUDIO'}
                </p>
              </div>
              {dateLabel && (
                <span
                  style={{ color: theme.subText }}
                  className="text-[11px] font-semibold uppercase tracking-[0.04em] shrink-0"
                >
                  {dateLabel}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bilah Kontrol Pemotretan (semua tombol >= 44x44px) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-3.5 sm:p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSwitchCamera}
            disabled={!stream || sessionActive}
            aria-label="Ganti kamera depan atau belakang"
            title="Ganti kamera"
            className="min-w-[44px] min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)] inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-45"
          >
            <SwitchCamera className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ganti Kamera</span>
          </button>

          <button
            type="button"
            onClick={() => setMirrorOverride(!mirror)}
            disabled={!stream}
            aria-label={mirror ? 'Matikan mode cermin' : 'Aktifkan mode cermin'}
            aria-pressed={mirror}
            title="Mode cermin"
            className={`min-w-[44px] min-h-[44px] px-3 rounded-full border inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-45 ${
              mirror
                ? 'bg-[#141414] text-white border-[#141414]'
                : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--ink)]'
            }`}
          >
            <FlipHorizontal className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cermin</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Matikan suara rana' : 'Nyalakan suara rana'}
            aria-pressed={soundEnabled}
            title="Suara rana"
            className="min-w-[44px] min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)] inline-flex items-center justify-center transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={sessionActive}
            aria-label="Unggah foto dari galeri"
            title="Unggah foto dari galeri"
            className="min-w-[44px] min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)] inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-45"
          >
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            <span className="hidden md:inline">Galeri</span>
          </button>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {sessionActive ? (
            <Button variant="secondary" size="sm" onClick={stopSession} className="gap-1.5">
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              Hentikan
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={handleStartCapture}
              disabled={!stream}
              className="gap-2"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              {retakeOnlySingleSlot
                ? `Ambil Ulang Pose ${targetSlotIndex + 1}`
                : filledCount > 0
                  ? `Lanjut Foto ${targetSlotIndex + 1}`
                  : totalPoses > 1
                    ? `Mulai ${totalPoses} Pose`
                    : 'Ambil Foto'}
            </Button>
          )}
        </div>
      </div>

      {/* Filmstrip Slot Pose (Indikator Progres & Retake Per Slot) */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
            Slot Pose ({filledCount}/{totalPoses})
          </p>
          {filledCount > 0 && !sessionActive && (
            <button
              type="button"
              onClick={onResetAll}
              className="min-h-[44px] px-2.5 text-xs font-medium text-[var(--ink)] underline underline-offset-4 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Ulangi Semua
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {photos.map((src, idx) => {
            const isActiveSlot = idx === targetSlotIndex;
            return (
              <div
                key={idx}
                className={`rounded-[14px] border p-2 flex flex-col gap-2 transition-colors ${
                  isActiveSlot
                    ? 'border-[#141414] bg-[#FFE066]/35'
                    : 'border-[var(--line)] bg-[var(--paper)]'
                }`}
              >
                <div className="aspect-[4/3] w-full rounded-[8px] overflow-hidden bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt={`Hasil pose ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-heading font-bold text-sm text-[var(--mute)]">
                      {idx + 1}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-[var(--ink)]">
                    Pose {idx + 1}
                  </span>
                  {src ? (
                    <button
                      type="button"
                      disabled={sessionActive}
                      onClick={() => onRetakeSlot(idx)}
                      className="min-h-[44px] min-w-[44px] px-2 rounded-full text-xs font-semibold text-[var(--ink)] bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--ink)] disabled:opacity-45"
                    >
                      Ulangi
                    </button>
                  ) : (
                    <span className="text-[11px] text-[var(--mute)]">
                      {isActiveSlot ? 'Aktif' : 'Menunggu'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
