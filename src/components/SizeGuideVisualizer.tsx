'use client';
import React, { useMemo, useRef, useState } from 'react';
import {
  Ruler,
  Smartphone,
  CreditCard,
  Laptop,
  Coins,
  Layers,
  Move,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import type { StickerShape } from '@/store/useStudioStore';

export type ComparisonScene = 'compare' | 'coin' | 'card' | 'phone' | 'laptop' | 'actual';

interface SceneInfo {
  id: ComparisonScene;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
  subtitle: string;
}

const SCENES: SceneInfo[] = [
  {
    id: 'compare',
    label: 'Bandingkan Semua',
    shortLabel: 'Semua',
    widthMm: 220,
    heightMm: 105,
    subtitle: 'Semua ukuran dijejerkan sejajar dengan Koin Rp500 (27 mm) & penggaris cm.',
  },
  {
    id: 'coin',
    label: 'Koin Rp500',
    shortLabel: 'Koin',
    widthMm: 130,
    heightMm: 95,
    subtitle: 'Perbandingan langsung dengan Koin Rp500 aluminium (diameter 27 mm).',
  },
  {
    id: 'card',
    label: 'Kartu ATM / e-KTP',
    shortLabel: 'Kartu',
    widthMm: 130,
    heightMm: 95,
    subtitle: 'Standar kartu ATM / e-KTP (85,6 × 54 mm). Geser stiker untuk melihat proporsinya.',
  },
  {
    id: 'phone',
    label: 'Casing HP',
    shortLabel: 'HP',
    widthMm: 130,
    heightMm: 175,
    subtitle: 'Ukuran smartphone standar (71 × 147 mm). Geser stiker di atas casing HP!',
  },
  {
    id: 'laptop',
    label: 'Laptop 13"',
    shortLabel: 'Laptop',
    widthMm: 340,
    heightMm: 245,
    subtitle: 'Tutup laptop 13 inci (304 × 212 mm). Geser stiker untuk simulasi posisi tempel.',
  },
  {
    id: 'actual',
    label: 'Ukuran Asli 1:1',
    shortLabel: 'Asli 1:1',
    widthMm: 120,
    heightMm: 120,
    subtitle: 'Kalibrasi layar dengan Kartu ATM/e-KTP agar ukuran stiker tampil 1:1 sesuai aslinya.',
  },
];

const DEFAULT_PRESETS = [25, 32, 44, 58];
const HEART_PATH =
  'M50 88 C47 85 10 58 10 31 C10 17 21 8 33 8 C41 8 47 13 50 19 C53 13 59 8 67 8 C79 8 90 17 90 31 C90 58 53 85 50 88 Z';

function getSizeRecommendation(mm: number): { badge: string; tip: string; analogy: string } {
  if (mm <= 28) {
    return {
      badge: 'Mini',
      analogy: 'Sebesar Koin Rp500 (27 mm)',
      tip: 'Pas untuk pin kecil di kerah baju, lanyard, atau sudut casing HP.',
    };
  }
  if (mm <= 38) {
    return {
      badge: 'Paling Laris',
      analogy: 'Sedikit lebih besar dari Koin Rp500',
      tip: 'Ukuran paling sering dipesan. Pas buat pin totebag, jaket denim, atau kolase stiker di HP.',
    };
  }
  if (mm <= 50) {
    return {
      badge: 'Sedang',
      analogy: 'Sekitar lebar 2,5 jari orang dewasa',
      tip: 'Gambar dan tulisan pendek masih terbaca jelas. Cocok untuk pin utama di tas atau pouch.',
    };
  }
  if (mm <= 65) {
    return {
      badge: 'Besar',
      analogy: 'Sedikit lebih tinggi dari lebar Kartu ATM (54 mm)',
      tip: 'Pas untuk ilustrasi yang punya banyak detail, fan-merch, atau stiker laptop.',
    };
  }
  return {
    badge: 'Jumbo',
    analogy: 'Hampir sepanjang Kartu ATM atau e-KTP (85,6 mm)',
    tip: 'Paling mencolok. Cocok ditempel di tutup laptop, koper, atau botol minum besar.',
  };
}

/** Bentuk stiker/pin SVG yang skalanya 100% akurat sesuai dimensi px yang diminta. */
function StickerGraphic({
  sizePx,
  shape,
  label,
  designPreviewUrl,
  isSelected = true,
}: {
  sizePx: number;
  shape: StickerShape;
  label?: string;
  designPreviewUrl?: string;
  isSelected?: boolean;
}) {
  const showText = sizePx >= 38;
  const fontSize = Math.max(9, Math.min(14, Math.round(sizePx * 0.2)));
  const clipId = React.useId();

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{ width: sizePx, height: sizePx }}
    >
      <svg
        viewBox="0 0 100 100"
        width={sizePx}
        height={sizePx}
        className={`overflow-visible transition-all duration-200 ${
          isSelected
            ? 'drop-shadow-[0_6px_12px_rgba(74,44,42,0.22)]'
            : 'drop-shadow-[0_3px_6px_rgba(74,44,42,0.14)] opacity-85 hover:opacity-100'
        }`}
      >
        <defs>
          {shape === 'round' && (
            <clipPath id={clipId}>
              <circle cx="50" cy="50" r="43" />
            </clipPath>
          )}
          {shape === 'square' && (
            <clipPath id={clipId}>
              <rect x="7" y="7" width="86" height="86" rx="14" />
            </clipPath>
          )}
          {shape === 'heart' && (
            <clipPath id={clipId}>
              <path d={HEART_PATH} />
            </clipPath>
          )}
        </defs>

        {/* Die-cut white border */}
        {shape === 'round' && (
          <>
            <circle cx="50" cy="50" r="49" fill="#FFFFFF" stroke={isSelected ? '#FF8B6A' : '#E7D7C9'} strokeWidth="2.5" />
            <circle cx="50" cy="50" r="43" fill="#FFD4BC" />
          </>
        )}
        {shape === 'square' && (
          <>
            <rect
              x="2"
              y="2"
              width="96"
              height="96"
              rx="18"
              fill="#FFFFFF"
              stroke={isSelected ? '#FF8B6A' : '#E7D7C9'}
              strokeWidth="2.5"
            />
            <rect x="7" y="7" width="86" height="86" rx="14" fill="#FFD4BC" />
          </>
        )}
        {shape === 'heart' && (
          <>
            <path
              d={HEART_PATH}
              fill="#FFFFFF"
              stroke="#FFFFFF"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <path
              d={HEART_PATH}
              fill="#FFD4BC"
              stroke={isSelected ? '#FF8B6A' : '#E7D7C9'}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Isi desain (jika ada preview dari studio) atau ilustrasi peach lucu */}
        {designPreviewUrl ? (
          <image
            href={designPreviewUrl}
            x="6"
            y="6"
            width="88"
            height="88"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        ) : (
          <g clipPath={`url(#${clipId})`}>
            {/* Latar dekoratif polka dot halus */}
            <circle cx="24" cy="28" r="3" fill="#FFF6EC" opacity="0.65" />
            <circle cx="77" cy="30" r="3.5" fill="#FFF6EC" opacity="0.65" />
            <circle cx="28" cy="74" r="2.5" fill="#FFF6EC" opacity="0.65" />
            <circle cx="74" cy="70" r="3" fill="#FFF6EC" opacity="0.65" />
            {/* Ikon peach kecil */}
            <circle cx="50" cy="48" r="18" fill="#FF9A85" />
            <path d="M50 31 C52 24 60 22 63 26 C59 31 53 33 50 31 Z" fill="#6BBF9B" />
            {/* Senyum imut */}
            <circle cx="44" cy="47" r="2" fill="#4A2C2A" />
            <circle cx="56" cy="47" r="2" fill="#4A2C2A" />
            <path d="M46 53 Q50 57 54 53" fill="none" stroke="#4A2C2A" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {/* Kilau glossy halus */}
        {shape === 'round' && (
          <path d="M26 24 Q38 14 54 18" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
        )}
      </svg>

      {label && showText && !designPreviewUrl && (
        <span
          className="absolute bottom-[10%] left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-white/90 text-[#4A2C2A] font-heading font-bold leading-none whitespace-nowrap shadow-xs pointer-events-none"
          style={{ fontSize }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

export interface SizeGuideVisualizerProps {
  /** Ukuran terpilih dalam mm (controlled). Jika tidak diisi, komponen mengelola state sendiri. */
  selectedSizeMm?: number;
  onSelectSizeMm?: (mm: number) => void;
  /** Bentuk stiker/pin terpilih. */
  selectedShape?: StickerShape;
  onSelectShape?: (shape: StickerShape) => void;
  /** Daftar ukuran cepat dalam mm (mis. [25, 32, 44, 58]). */
  presetSizes?: number[];
  /** Tampilkan slider ukuran bebas 20mm–100mm. */
  allowCustomSlider?: boolean;
  /** Tampilkan tombol pemilih bentuk di dalam komponen. */
  showShapeControls?: boolean;
  /** Tampilkan tombol preset ukuran di dalam komponen. */
  showPresetButtons?: boolean;
  /** Preview gambar desain asli user (opsional). */
  designPreviewUrl?: string;
  /** Mode ringkas untuk disematkan di samping form setup. */
  compact?: boolean;
  /** Scene awal yang ditampilkan. */
  initialScene?: ComparisonScene;
}

export function SizeGuideVisualizer({
  selectedSizeMm,
  onSelectSizeMm,
  selectedShape,
  onSelectShape,
  presetSizes = DEFAULT_PRESETS,
  allowCustomSlider = true,
  showShapeControls = false,
  showPresetButtons = true,
  designPreviewUrl,
  compact = false,
  initialScene = 'compare',
}: SizeGuideVisualizerProps) {
  const [internalMm, setInternalMm] = useState<number>(selectedSizeMm ?? presetSizes[1] ?? 32);
  const [internalShape, setInternalShape] = useState<StickerShape>(selectedShape ?? 'round');
  const [scene, setScene] = useState<ComparisonScene>(initialScene);

  // Posisi stiker saat di-drag di atas permukaan (dalam persen 0..100 relatif terhadap container permukaan).
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isDragging, setIsDragging] = useState(false);
  const surfaceRef = useRef<HTMLDivElement | null>(null);

  // Kalibrasi 1:1 (px per mm, default CSS 96dpi ≈ 3.78 px/mm, bisa disesuaikan 2.5–6.0).
  const [pxPerMmActual, setPxPerMmActual] = useState<number>(3.78);

  const sizeMm = selectedSizeMm ?? internalMm;
  const shape = selectedShape ?? internalShape;

  const setSizeMm = (mm: number) => {
    const clamped = Math.max(20, Math.min(100, Math.round(mm)));
    setInternalMm(clamped);
    onSelectSizeMm?.(clamped);
  };

  const setShape = (next: StickerShape) => {
    setInternalShape(next);
    onSelectShape?.(next);
  };

  const activeScene = useMemo(() => SCENES.find((s) => s.id === scene) ?? SCENES[0], [scene]);
  const recommendation = useMemo(() => getSizeRecommendation(sizeMm), [sizeMm]);

  // Skala tampilan (px per mm) agar semua objek perbandingan muat proporsional di stage.
  const stageScale = useMemo(() => {
    if (scene === 'actual') return pxPerMmActual;
    if (scene === 'laptop') return compact ? 0.95 : 1.25;
    if (scene === 'phone') return compact ? 1.55 : 1.95;
    if (scene === 'compare') return compact ? 1.75 : 2.25;
    return compact ? 2.45 : 3.0; // coin & card
  }, [scene, compact, pxPerMmActual]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !surfaceRef.current) return;
    const rect = surfaceRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setDragPos({
      x: Math.max(8, Math.min(92, x)),
      y: Math.max(8, Math.min(92, y)),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const sceneIcon = (id: ComparisonScene) => {
    switch (id) {
      case 'compare':
        return <Layers className="w-3.5 h-3.5" />;
      case 'coin':
        return <Coins className="w-3.5 h-3.5" />;
      case 'card':
        return <CreditCard className="w-3.5 h-3.5" />;
      case 'phone':
        return <Smartphone className="w-3.5 h-3.5" />;
      case 'laptop':
        return <Laptop className="w-3.5 h-3.5" />;
      case 'actual':
        return <Ruler className="w-3.5 h-3.5" />;
    }
  };

  // Daftar ukuran yang ditampilkan di mode "Bandingkan Semua".
  const compareList = useMemo(() => {
    const set = new Set(presetSizes);
    set.add(sizeMm);
    return Array.from(set).sort((a, b) => a - b);
  }, [presetSizes, sizeMm]);

  const stickerPx = Math.round(sizeMm * stageScale);

  return (
    <div className="w-full max-w-full min-w-0 overflow-hidden bg-[var(--color-paper)] rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] p-4 sm:p-5 md:p-6 flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-peach-deep)]">
            <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
            Perbandingan Ukuran
          </div>
          <h3 className="font-heading font-bold text-lg md:text-xl text-[var(--color-cocoa)]">
            Seberapa besar {sizeMm} mm ({(sizeMm / 10).toFixed(1)} cm)?
          </h3>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-peach-soft)] text-[var(--color-peach-deep)] border border-[var(--color-peach)]">
          {recommendation.badge}
        </span>
      </div>

      {/* Tab Pilihan Objek Pembanding */}
      <div className="flex flex-wrap gap-1.5">
        {SCENES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setScene(s.id);
              setDragPos({ x: 50, y: 50 });
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full text-xs font-semibold border transition-colors ${
              scene === s.id
                ? 'bg-[var(--color-peach)] border-[var(--color-peach-deep)] text-[var(--color-cocoa)]'
                : 'bg-[var(--color-cream)] border-[var(--color-border-warm)] text-[var(--color-cocoa-70)] hover:border-[var(--color-peach)]'
            }`}
          >
            {sceneIcon(s.id)}
            <span>{compact ? s.shortLabel : s.label}</span>
          </button>
        ))}
      </div>

      {/* Area Visualisasi Skala */}
      <div
        className="relative w-full max-w-full min-w-0 rounded-[20px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] overflow-hidden flex flex-col items-center justify-center p-3 sm:p-5 md:p-6"
        style={{
          minHeight: compact ? 240 : 300,
          backgroundImage:
            'radial-gradient(rgba(74, 44, 42, 0.08) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        {/* 1. MODE: BANDINGKAN SEMUA UKURAN */}
        {scene === 'compare' && (
          <div className="w-full min-w-0 flex flex-col items-center gap-5">
            <div className="w-full max-w-full overflow-x-auto pb-2">
              <div className="flex items-end justify-start sm:justify-center gap-3 sm:gap-5 w-max mx-auto px-2 pt-3">
                {/* Referensi Koin Rp500 (27 mm) */}
                <div className="flex flex-col items-center gap-2">
                  <div
                    className="rounded-full border-2 border-[#B8B0A6] bg-gradient-to-br from-[#F3EFEA] via-[#DCD6CE] to-[#BDB6AC] flex flex-col items-center justify-center shadow-sm text-[#4A2C2A] select-none"
                    style={{
                      width: Math.round(27 * stageScale),
                      height: Math.round(27 * stageScale),
                    }}
                  >
                    <span className="font-heading font-bold text-[10px] leading-none">Rp500</span>
                    <span className="text-[8px] opacity-75">27mm</span>
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-bold text-[var(--color-cocoa-70)]">Koin Rp500</p>
                    <p className="text-[10px] text-[var(--color-cocoa-70)]">2,7 cm</p>
                  </div>
                </div>

                <div className="h-16 w-[1.5px] bg-[var(--color-border-warm)] self-center" />

                {/* Semua Ukuran Stiker */}
                {compareList.map((mm) => {
                  const selected = mm === sizeMm;
                  const px = Math.round(mm * stageScale);
                  return (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => setSizeMm(mm)}
                      className={`group flex flex-col items-center gap-2 p-2 rounded-[16px] transition-all ${
                        selected
                          ? 'bg-[var(--color-paper)] ring-2 ring-[var(--color-peach-deep)] shadow-sm'
                          : 'hover:bg-[var(--color-paper)]/60'
                      }`}
                    >
                      <StickerGraphic
                        sizePx={px}
                        shape={shape}
                        label={`${mm}mm`}
                        designPreviewUrl={designPreviewUrl}
                        isSelected={selected}
                      />
                      <div className="text-center">
                        <p
                          className={`text-xs font-bold ${
                            selected ? 'text-[var(--color-peach-deep)]' : 'text-[var(--color-cocoa)]'
                          }`}
                        >
                          {mm} mm
                        </p>
                        <p className="text-[10px] text-[var(--color-cocoa-70)]">
                          {(mm / 10).toFixed(1)} cm
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Penggaris cm proporsional */}
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-end border-b-[1.5px] border-[var(--color-cocoa-70)]">
                {[0, 1, 2, 3, 4, 5, 6].map((cm) => (
                  <div
                    key={cm}
                    className="relative border-l border-[var(--color-cocoa-70)]"
                    style={{
                      width: cm === 6 ? 1 : Math.round(10 * stageScale),
                      height: 12,
                    }}
                  >
                    <span className="absolute -top-4 -left-1.5 text-[9px] font-mono text-[var(--color-cocoa-70)]">
                      {cm}
                    </span>
                  </div>
                ))}
              </div>
              <span className="text-[10px] font-mono text-[var(--color-cocoa-70)] text-center">
                Skala penggaris (cm), geser ke samping di HP atau ketuk ukuran di atas
              </span>
            </div>
          </div>
        )}

        {/* 2. MODE: KOIN Rp500 (27 mm) */}
        {scene === 'coin' && (
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-end justify-center gap-8 md:gap-12">
              <div className="flex flex-col items-center gap-2">
                <div
                  className="rounded-full border-2 border-[#B8B0A6] bg-gradient-to-br from-[#F7F4F0] via-[#DFDAD2] to-[#C2BBB0] flex flex-col items-center justify-center shadow-md text-[#4A2C2A] select-none"
                  style={{
                    width: Math.round(27 * stageScale),
                    height: Math.round(27 * stageScale),
                  }}
                >
                  <span className="font-heading font-bold text-xs">Rp500</span>
                  <span className="text-[10px] opacity-75">27 mm</span>
                </div>
                <span className="text-xs font-semibold text-[var(--color-cocoa-70)]">Koin Rp500 (2,7 cm)</span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <StickerGraphic
                  sizePx={stickerPx}
                  shape={shape}
                  label={`${sizeMm}mm`}
                  designPreviewUrl={designPreviewUrl}
                />
                <span className="text-xs font-bold text-[var(--color-peach-deep)]">
                  Stikermu ({sizeMm} mm / {(sizeMm / 10).toFixed(1)} cm)
                </span>
              </div>
            </div>
            <p className="text-xs text-[var(--color-cocoa-70)] bg-[var(--color-paper)] px-3 py-1.5 rounded-full border border-[var(--color-border-warm)]">
              Rasio diameter: <strong>{(sizeMm / 27).toFixed(2)}×</strong> lebih {sizeMm >= 27 ? 'besar' : 'kecil'} dari koin Rp500
            </p>
          </div>
        )}

        {/* 3. MODE: KARTU ATM / e-KTP (85.6 x 54 mm) */}
        {scene === 'card' && (
          <div className="flex flex-col items-center gap-3">
            <div
              ref={surfaceRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative rounded-[14px] bg-gradient-to-br from-[#5B7B8C] via-[#466375] to-[#344B5A] shadow-lg border border-white/25 overflow-visible select-none"
              style={{
                width: Math.round(85.6 * stageScale),
                height: Math.round(54 * stageScale),
              }}
            >
              {/* Detail visual kartu ATM */}
              <div className="absolute top-[22%] left-[10%] w-[15%] h-[20%] rounded-[4px] bg-[#E8C872]/90 border border-[#B8933B]" />
              <div className="absolute top-[14%] right-[8%] text-[10px] font-heading font-bold text-white/75 tracking-wider">
                ATM / e-KTP
              </div>
              <div className="absolute bottom-[20%] left-[10%] text-[10px] font-mono text-white/70 tracking-widest">
                85,6 × 54 mm
              </div>

              {/* Stiker bisa di-drag */}
              <div
                onPointerDown={handlePointerDown}
                style={{
                  left: `${dragPos.x}%`,
                  top: `${dragPos.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute touch-none ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab'}`}
                title="Geser stiker di atas kartu"
              >
                <StickerGraphic
                  sizePx={stickerPx}
                  shape={shape}
                  label={`${sizeMm}mm`}
                  designPreviewUrl={designPreviewUrl}
                />
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-cocoa-70)]">
              <Move className="w-3.5 h-3.5 text-[var(--color-peach-deep)]" />
              Geser stiker di atas kartu untuk melihat perbandingannya
            </span>
          </div>
        )}

        {/* 4. MODE: CASING HP (71 x 147 mm) */}
        {scene === 'phone' && (
          <div className="flex flex-col items-center gap-3">
            <div
              ref={surfaceRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative rounded-[26px] bg-gradient-to-b from-[#FAF3EB] to-[#EFE1D2] border-[3px] border-[#4A2C2A]/20 shadow-lg select-none"
              style={{
                width: Math.round(71 * stageScale),
                height: Math.round(147 * stageScale),
              }}
            >
              {/* Modul kamera belakang HP */}
              <div className="absolute top-3 left-3 w-[36%] aspect-square rounded-[14px] bg-[#4A2C2A]/10 border border-[#4A2C2A]/15 p-1.5 grid grid-cols-2 gap-1">
                <div className="rounded-full bg-[#3A2827]/85 border border-white/40" />
                <div className="rounded-full bg-[#3A2827]/20" />
                <div className="rounded-full bg-[#3A2827]/85 border border-white/40" />
                <div className="rounded-full bg-[#FFF6EC] border border-[#4A2C2A]/20 scale-75" />
              </div>

              <div className="absolute bottom-2.5 inset-x-0 text-center text-[9px] font-mono text-[var(--color-cocoa-70)] opacity-70 pointer-events-none">
                HP 71 × 147 mm
              </div>

              {/* Stiker bisa di-drag */}
              <div
                onPointerDown={handlePointerDown}
                style={{
                  left: `${dragPos.x}%`,
                  top: `${dragPos.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute touch-none ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab'}`}
                title="Geser posisi stiker di casing HP"
              >
                <StickerGraphic
                  sizePx={stickerPx}
                  shape={shape}
                  label={`${sizeMm}mm`}
                  designPreviewUrl={designPreviewUrl}
                />
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-cocoa-70)]">
              <Move className="w-3.5 h-3.5 text-[var(--color-peach-deep)]" />
              Geser stiker di casing HP untuk mencoba posisi tempel
            </span>
          </div>
        )}

        {/* 5. MODE: LAPTOP 13" (304 x 212 mm) */}
        {scene === 'laptop' && (
          <div className="flex flex-col items-center gap-3 w-full overflow-x-auto">
            <div
              ref={surfaceRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative rounded-[14px] bg-gradient-to-br from-[#ECE6DF] to-[#D8CFC6] border-2 border-[#4A2C2A]/20 shadow-lg select-none shrink-0"
              style={{
                width: Math.round(304 * stageScale),
                height: Math.round(212 * stageScale),
              }}
            >
              {/* Logo tengah tutup laptop */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-8 h-8 rounded-full bg-white/45 border border-white/60" />
              </div>
              <div className="absolute bottom-2 right-3 text-[10px] font-mono text-[var(--color-cocoa-70)] opacity-70 pointer-events-none">
                Laptop 13&quot; (304 × 212 mm)
              </div>

              {/* Stiker bisa di-drag */}
              <div
                onPointerDown={handlePointerDown}
                style={{
                  left: `${dragPos.x}%`,
                  top: `${dragPos.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute touch-none ${isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab'}`}
                title="Geser posisi stiker di tutup laptop"
              >
                <StickerGraphic
                  sizePx={stickerPx}
                  shape={shape}
                  label={`${sizeMm}mm`}
                  designPreviewUrl={designPreviewUrl}
                />
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-cocoa-70)]">
              <Move className="w-3.5 h-3.5 text-[var(--color-peach-deep)]" />
              Geser stiker di atas tutup laptop 13 inci
            </span>
          </div>
        )}

        {/* 6. MODE: UKURAN ASLI 1:1 (KALIBRASI LAYAR) */}
        {scene === 'actual' && (
          <div className="w-full flex flex-col items-center gap-4">
            <div className="flex flex-col items-center gap-2">
              <StickerGraphic
                sizePx={Math.round(sizeMm * pxPerMmActual)}
                shape={shape}
                label={`${sizeMm}mm`}
                designPreviewUrl={designPreviewUrl}
              />
              <span className="text-xs font-bold text-[var(--color-peach-deep)]">
                Tampilan 1:1 · {sizeMm} mm ({(sizeMm / 10).toFixed(1)} cm)
              </span>
            </div>

            {/* Kalibrasi dengan Kartu ATM / e-KTP fisik */}
            <div className="w-full max-w-md bg-[var(--color-paper)] rounded-[16px] border border-[var(--color-border-warm)] p-3.5 flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-between w-full text-xs">
                <span className="font-semibold text-[var(--color-cocoa)] flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-peach-deep)]" />
                  Kalibrasi Layar (Tempelkan Kartu ATM/e-KTP)
                </span>
                <button
                  type="button"
                  onClick={() => setPxPerMmActual(3.78)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-cocoa-70)] hover:text-[var(--color-peach-deep)]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
              {/* Garis lebar kartu 85.6 mm */}
              <div className="w-full overflow-x-auto flex justify-center py-1">
                <div
                  className="h-7 rounded-[6px] border-2 border-dashed border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)]/50 flex items-center justify-center text-[10px] font-mono font-bold text-[var(--color-cocoa)] shrink-0"
                  style={{ width: Math.round(85.6 * pxPerMmActual) }}
                >
                  ← Lebar Kartu ATM (85,6 mm) →
                </div>
              </div>
              <input
                type="range"
                aria-label="Kalibrasi skala layar"
                min={2.4}
                max={6.0}
                step={0.02}
                value={pxPerMmActual}
                onChange={(e) => setPxPerMmActual(parseFloat(e.target.value))}
                className="w-full accent-[var(--color-peach-deep)]"
              />
              <p className="text-[11px] text-[var(--color-cocoa-70)] text-center">
                Geser slider sampai kotak putus-putus selebar kartu ATM/e-KTP aslimu di layar, maka stiker di atas tampil <strong>100% ukuran asli</strong>.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Deskripsi Scene */}
      <p className="text-xs text-[var(--color-cocoa-70)] -mt-2">{activeScene.subtitle}</p>

      {/* Kontrol Bentuk & Ukuran */}
      <div className="flex flex-col gap-3">
        {showShapeControls && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-cocoa-70)] mr-1">Bentuk:</span>
            {(['round', 'square', 'heart'] as StickerShape[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShape(s)}
                className={`px-3.5 min-h-[44px] rounded-full text-xs font-semibold capitalize border transition-colors ${
                  shape === s
                    ? 'bg-[var(--color-peach-soft)] border-[var(--color-peach-deep)] text-[var(--color-cocoa)]'
                    : 'bg-[var(--color-cream)] border-[var(--color-border-warm)] text-[var(--color-cocoa-70)]'
                }`}
              >
                {s === 'round' ? 'Bulat' : s === 'square' ? 'Kotak' : 'Hati'}
              </button>
            ))}
          </div>
        )}

        {showPresetButtons && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-cocoa-70)] mr-1">Ukuran:</span>
            {presetSizes.map((mm) => (
              <button
                key={mm}
                type="button"
                onClick={() => setSizeMm(mm)}
                className={`px-3.5 min-h-[44px] rounded-full text-xs font-bold border transition-colors ${
                  sizeMm === mm
                    ? 'bg-[var(--color-peach)] border-[var(--color-peach-deep)] text-[var(--color-cocoa)]'
                    : 'bg-[var(--color-cream)] border-[var(--color-border-warm)] text-[var(--color-cocoa-70)] hover:border-[var(--color-peach)]'
                }`}
              >
                {mm}mm
              </button>
            ))}
          </div>
        )}

        {allowCustomSlider && (
          <div className="flex flex-col gap-1.5 bg-[var(--color-cream)] px-4 py-3 rounded-[16px] border border-[var(--color-border-warm)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-cocoa)]">
              <span>Coba geser ukuran bebas (mm)</span>
              <span className="font-mono text-[var(--color-peach-deep)]">
                {sizeMm} mm · {(sizeMm / 10).toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              aria-label="Ukuran stiker dalam milimeter"
              min={20}
              max={100}
              step={1}
              value={sizeMm}
              onChange={(e) => setSizeMm(Number(e.target.value))}
              className="w-full accent-[var(--color-peach-deep)]"
            />
            <div className="flex justify-between text-[10px] font-mono text-[var(--color-cocoa-70)]">
              <span>20mm</span>
              <span>33mm</span>
              <span>44mm</span>
              <span>58mm</span>
              <span>80mm</span>
              <span>100mm</span>
            </div>
          </div>
        )}
      </div>

      {/* Tips & Analogi Ukuran */}
      <div className="rounded-[16px] bg-[var(--color-mint)]/35 border border-[var(--color-mint-deep)]/20 p-3.5 flex items-start gap-2.5">
        <Ruler className="w-4 h-4 text-[var(--color-mint-deep)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-[var(--color-cocoa)] leading-relaxed">
          <p className="font-bold">{recommendation.analogy}</p>
          <p className="text-[var(--color-cocoa-70)] mt-0.5">{recommendation.tip}</p>
        </div>
      </div>
    </div>
  );
}
