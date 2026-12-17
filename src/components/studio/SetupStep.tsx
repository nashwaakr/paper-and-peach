'use client';
import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Layers, Square } from 'lucide-react';
import { useStudioStore, type CanvasMode, type StickerShape } from '@/store/useStudioStore';
import { Button } from '@/components/ui/Button';
import { getProduct } from '@/lib/pricing';
import { A5_SHEET, HEART_PATH } from '@/lib/studioActions';
import { SizeGuideVisualizer } from '@/components/SizeGuideVisualizer';

const ALL_SHAPES: StickerShape[] = ['round', 'square', 'heart'];
const DEFAULT_SIZES = ['25mm', '32mm', '44mm', '58mm'];

const SHAPE_LABEL: Record<StickerShape, string> = {
  round: 'Bulat',
  square: 'Kotak',
  heart: 'Hati',
};

function parseMm(label: string): number {
  const n = parseInt(label.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : 32;
}

function A5SheetPreview({ shape }: { shape: StickerShape }) {
  return (
    <div className="w-full bg-[var(--color-paper)] rounded-[28px] border-[1.5px] border-[var(--color-border-warm)] p-5 sm:p-6 md:p-7 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-cocoa-70)]">
            Pratinjau Lembar Cetak
          </p>
          <h2 className="font-heading font-bold text-lg md:text-xl text-[var(--ink)]">
            Kertas A5 (14,8 × 21,0 cm)
          </h2>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFE066] text-[#141414]">
          5 Stiker · 58 mm
        </span>
      </div>

      <div className="w-full rounded-[20px] border border-[var(--color-border-warm)] bg-[var(--color-cream)] p-5 sm:p-6 flex flex-col items-center justify-center gap-3">
        <div className="flex items-center gap-2 text-[11px] font-mono font-semibold text-[var(--color-cocoa-70)]">
          <span>←</span>
          <span>148 mm (14,8 cm)</span>
          <span>→</span>
        </div>

        <div className="flex items-center gap-3 w-full justify-center">
          <div className="w-full max-w-[230px] aspect-[148/210] bg-white rounded-[12px] border-[1.5px] border-[#141414]/25 shadow-[0_12px_28px_-14px_rgba(20,20,20,0.22)] p-2">
            <svg
              viewBox={`0 0 ${A5_SHEET.width} ${A5_SHEET.height}`}
              className="w-full h-full"
              role="img"
              aria-label="Pratinjau tata letak 5 stiker di kertas A5"
            >
              <rect
                x={A5_SHEET.margin}
                y={A5_SHEET.margin}
                width={A5_SHEET.width - A5_SHEET.margin * 2}
                height={A5_SHEET.height - A5_SHEET.margin * 2}
                rx={10}
                fill="none"
                stroke="rgba(20,20,20,0.16)"
                strokeWidth={2}
                strokeDasharray="8 6"
              />
              {A5_SHEET.slots.map((slot) => (
                <g key={slot.id}>
                  {shape === 'round' && (
                    <circle
                      cx={slot.cx}
                      cy={slot.cy}
                      r={slot.size / 2}
                      fill="#F4F1EA"
                      stroke="#141414"
                      strokeWidth={3}
                      strokeDasharray="10 7"
                    />
                  )}
                  {shape === 'square' && (
                    <rect
                      x={slot.x}
                      y={slot.y}
                      width={slot.size}
                      height={slot.size}
                      rx={24}
                      fill="#F4F1EA"
                      stroke="#141414"
                      strokeWidth={3}
                      strokeDasharray="10 7"
                    />
                  )}
                  {shape === 'heart' && (
                    <path
                      d={HEART_PATH}
                      transform={`translate(${slot.x} ${slot.y + (slot.size - 0.9 * slot.size) / 2}) scale(${slot.size / 100})`}
                      fill="#F4F1EA"
                      stroke="#141414"
                      strokeWidth={3 / (slot.size / 100)}
                      strokeDasharray="4 3"
                    />
                  )}
                  <text
                    x={slot.cx}
                    y={slot.cy - 4}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#141414"
                    fontSize={30}
                    fontWeight={700}
                    fontFamily="system-ui, sans-serif"
                  >
                    #{slot.id}
                  </text>
                  <text
                    x={slot.cx}
                    y={slot.cy + 30}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#5C5953"
                    fontSize={18}
                    fontWeight={600}
                    fontFamily="system-ui, sans-serif"
                  >
                    58 mm
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <div className="hidden sm:flex flex-col items-center justify-center text-[11px] font-mono font-semibold text-[var(--color-cocoa-70)] [writing-mode:vertical-rl]">
            210 mm (21,0 cm)
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-[14px] bg-[var(--color-cream)] border border-[var(--color-border-warm)] p-3">
          <p className="font-semibold text-[var(--ink)]">Ukuran Kertas</p>
          <p className="text-[var(--color-cocoa-70)] mt-0.5">A5 (148 × 210 mm), setengah kertas A4</p>
        </div>
        <div className="rounded-[14px] bg-[var(--color-cream)] border border-[var(--color-border-warm)] p-3">
          <p className="font-semibold text-[var(--ink)]">Isi 5 Stiker</p>
          <p className="text-[var(--color-cocoa-70)] mt-0.5">Bisa 5 gambar beda atau duplikat gambar favorit</p>
        </div>
        <div className="rounded-[14px] bg-[var(--color-cream)] border border-[var(--color-border-warm)] p-3">
          <p className="font-semibold text-[var(--ink)]">Bebas Diatur</p>
          <p className="text-[var(--color-cocoa-70)] mt-0.5">Geser, cubit zoom, putar, dan tambah teks</p>
        </div>
      </div>
    </div>
  );
}

export function SetupStep() {
  const searchParams = useSearchParams();
  const { setSetupComplete, setCanvasConfig, setProductId, productId, canvasConfig } =
    useStudioStore();
  const product = productId ? getProduct(productId) : undefined;

  const paramMode = searchParams.get('mode');
  const paramProduct = searchParams.get('product');
  const defaultMode: CanvasMode =
    paramMode === 'a5' ||
    paramProduct === 'sticker-sheet' ||
    productId === 'sticker-sheet' ||
    canvasConfig.mode === 'a5-sheet'
      ? 'a5-sheet'
      : 'single';

  const [mode, setMode] = useState<CanvasMode>(defaultMode);

  // Pilihan bentuk & ukuran mengikuti produk yang dipilih di halaman shop
  // (kalau produknya tidak punya bentuk/ukuran yang didukung studio, pakai semua).
  const shapes = product
    ? ALL_SHAPES.filter((s) => product.shapes.includes(s))
    : ALL_SHAPES;
  const shapeOptions = shapes.length ? shapes : ALL_SHAPES;
  const mmSizes = product ? product.sizes.filter((sz) => /^\d+mm$/.test(sz)) : [];
  const sizeOptions = mmSizes.length ? mmSizes : DEFAULT_SIZES;

  const paramShape = searchParams.get('shape') as StickerShape | null;
  const paramSize = searchParams.get('size');

  const initialShape =
    paramShape && shapeOptions.includes(paramShape)
      ? paramShape
      : defaultMode === 'a5-sheet'
        ? 'square'
        : shapeOptions[0];
  const initialSize =
    paramSize && sizeOptions.includes(paramSize)
      ? paramSize
      : sizeOptions.includes('32mm')
        ? '32mm'
        : sizeOptions[0];

  const [shape, setShape] = useState<StickerShape>(initialShape);
  const [size, setSize] = useState(initialSize);

  const presetNumbers = sizeOptions.map(parseMm);
  const selectedMm = parseMm(size);

  const handleSelectMm = (mm: number) => {
    const exactMatch = sizeOptions.find((sz) => parseMm(sz) === mm);
    if (exactMatch) {
      setSize(exactMatch);
    } else {
      setSize(`${mm}mm`);
    }
  };

  const handleStart = () => {
    if (mode === 'a5-sheet') {
      setProductId('sticker-sheet');
      setCanvasConfig({
        mode: 'a5-sheet',
        shape,
        size: A5_SHEET.width,
        height: A5_SHEET.height,
        bleed: A5_SHEET.margin,
        sizeLabel: 'A5 (5 Stiker)',
        slotCount: 5,
      });
      setSetupComplete(true);
      return;
    }

    if (productId === 'sticker-sheet') {
      setProductId('pin-custom');
    }
    setCanvasConfig({
      mode: 'single',
      shape,
      size: 500,
      bleed: 20,
      sizeLabel: size,
    });
    setSetupComplete(true);
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-2 md:px-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Pilihan Mode, Bentuk & Ukuran */}
        <div className="lg:col-span-5 bg-[var(--color-paper)] p-6 md:p-8 rounded-[28px] border-[1.5px] border-[var(--color-border-warm)] shadow-[var(--shadow-sticker)]">
          <h1 className="text-3xl font-heading font-bold text-[var(--ink)] mb-2 text-center lg:text-left">
            Atur Desainmu
          </h1>
          <p className="text-center lg:text-left text-sm text-[var(--color-cocoa-70)] mb-6">
            {mode === 'a5-sheet'
              ? 'Susun 5 stiker sekaligus dalam 1 lembar kertas A5.'
              : product
                ? product.name
                : 'Pilih bentuk & ukuran, lalu lihat perbandingannya di sebelah.'}
          </p>

          {/* Pemilih Tipe Kanvas: Satuan vs Lembar A5 (5 Stiker) */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-2.5">
              Tipe Kanvas
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={mode === 'single'}
                onClick={() => setMode('single')}
                className={`min-h-[56px] p-3 border-[1.5px] rounded-[16px] text-left transition-all flex flex-col justify-center gap-0.5 ${
                  mode === 'single'
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                    : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--ink)] hover:border-[var(--ink)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                  <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Satuan
                </span>
                <span
                  className={`text-[11px] ${
                    mode === 'single' ? 'text-white/80' : 'text-[var(--color-cocoa-70)]'
                  }`}
                >
                  1 pin / 1 stiker
                </span>
              </button>

              <button
                type="button"
                aria-pressed={mode === 'a5-sheet'}
                onClick={() => setMode('a5-sheet')}
                className={`min-h-[56px] p-3 border-[1.5px] rounded-[16px] text-left transition-all flex flex-col justify-center gap-0.5 ${
                  mode === 'a5-sheet'
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                    : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--ink)] hover:border-[var(--ink)]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Lembar A5
                </span>
                <span
                  className={`text-[11px] ${
                    mode === 'a5-sheet' ? 'text-white/80' : 'text-[var(--color-cocoa-70)]'
                  }`}
                >
                  5 stiker sekaligus
                </span>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-3">
              {mode === 'a5-sheet' ? 'Bentuk Panduan Potong (5 Slot)' : 'Pilih Bentuk'}
            </label>
            <div className="flex gap-3">
              {(mode === 'a5-sheet' ? ALL_SHAPES : shapeOptions).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShape(s)}
                  className={`flex-1 min-h-[48px] py-3 border-[1.5px] rounded-[16px] font-semibold transition-all ${
                    shape === s
                      ? 'border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)] text-[var(--color-cocoa)]'
                      : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa-70)] hover:border-[var(--ink)]'
                  }`}
                >
                  {SHAPE_LABEL[s]}
                </button>
              ))}
            </div>
          </div>

          {mode === 'single' ? (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-3">
                <label className="block text-sm font-semibold text-[var(--color-cocoa)]">
                  Pilih Ukuran
                </label>
                <span className="text-xs font-mono font-bold text-[var(--color-peach-deep)]">
                  {selectedMm} mm ({(selectedMm / 10).toFixed(1)} cm)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
                {sizeOptions.map((sz) => {
                  const mm = parseMm(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`py-3 px-3 border-[1.5px] rounded-[16px] font-semibold transition-all flex flex-col items-center ${
                        size === sz
                          ? 'border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)] text-[var(--color-cocoa)]'
                          : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa-70)] hover:border-[var(--ink)]'
                      }`}
                    >
                      <span className="text-base font-bold">{sz}</span>
                      <span className="text-[11px] opacity-75">{(mm / 10).toFixed(1)} cm</span>
                    </button>
                  );
                })}
              </div>
              {!sizeOptions.includes(size) && (
                <p className="text-xs text-[var(--color-peach-deep)] font-semibold mt-2.5">
                  Ukuran custom terpilih: {size} ({(selectedMm / 10).toFixed(1)} cm)
                </p>
              )}
            </div>
          ) : (
            <div className="mb-8 rounded-[18px] bg-[var(--color-cream)] border border-[var(--color-border-warm)] p-4">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-sm font-bold text-[var(--ink)]">Kertas A5 Standar</span>
                <span className="text-xs font-mono font-bold text-[var(--ink)]">148 × 210 mm</span>
              </div>
              <p className="text-xs text-[var(--color-cocoa-70)] leading-relaxed">
                Muat 5 stiker berukuran sekitar 58 mm dalam 1 lembar. Kamu bisa unggah sampai 5 gambar sekaligus atau tambah satu per satu di dalam studio.
              </p>
            </div>
          )}

          <Button variant="primary" className="w-full py-4 text-lg" onClick={handleStart}>
            {mode === 'a5-sheet' ? 'Mulai Desain A5 (5 Stiker)' : `Mulai Desain (${size})`}
          </Button>
        </div>

        {/* Simulasi Ukuran Interaktif Live */}
        <div className="lg:col-span-7">
          {mode === 'a5-sheet' ? (
            <A5SheetPreview shape={shape} />
          ) : (
            <SizeGuideVisualizer
              selectedSizeMm={selectedMm}
              onSelectSizeMm={handleSelectMm}
              selectedShape={shape}
              onSelectShape={setShape}
              presetSizes={presetNumbers}
              allowCustomSlider={!product || product.category === 'stickers'}
              showShapeControls={false}
              showPresetButtons={false}
              compact
              initialScene="compare"
            />
          )}
        </div>
      </div>
    </div>
  );
}
