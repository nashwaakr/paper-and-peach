'use client';
import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useStudioStore, StickerShape } from '@/store/useStudioStore';
import { Button } from '@/components/ui/Button';
import { getProduct } from '@/lib/pricing';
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

export function SetupStep() {
  const searchParams = useSearchParams();
  const { setSetupComplete, setCanvasConfig, productId } = useStudioStore();
  const product = productId ? getProduct(productId) : undefined;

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
    paramShape && shapeOptions.includes(paramShape) ? paramShape : shapeOptions[0];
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
      // Kalau user pilih ukuran dari slider bebas (mis. 33mm), pakai ukuran custom tersebut.
      setSize(`${mm}mm`);
    }
  };

  const handleStart = () => {
    setCanvasConfig({ shape, size: 500, bleed: 20, sizeLabel: size });
    setSetupComplete(true);
  };

  return (
    <div className="max-w-6xl mx-auto py-6 px-2 md:px-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Pilihan Bentuk & Ukuran */}
        <div className="lg:col-span-5 bg-[var(--color-paper)] p-6 md:p-8 rounded-[28px] border-[1.5px] border-[var(--color-border-warm)] shadow-[var(--shadow-sticker)]">
          <h2 className="text-3xl font-heading font-bold text-[var(--color-cocoa)] mb-2 text-center lg:text-left">
            Atur Desainmu
          </h2>
          <p className="text-center lg:text-left text-sm text-[var(--color-cocoa-70)] mb-6">
            {product ? product.name : 'Pilih bentuk & ukuran, lalu lihat perbandingannya di sebelah.'}
          </p>

          <div className="mb-6">
            <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-3">
              Pilih Bentuk
            </label>
            <div className="flex gap-3">
              {shapeOptions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShape(s)}
                  className={`flex-1 py-3.5 border-[1.5px] rounded-[16px] font-semibold transition-all ${
                    shape === s
                      ? 'border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)] text-[var(--color-cocoa)]'
                      : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa-70)] hover:border-[var(--color-peach)]'
                  }`}
                >
                  {SHAPE_LABEL[s]}
                </button>
              ))}
            </div>
          </div>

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
                        : 'border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa-70)] hover:border-[var(--color-peach)]'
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

          <Button variant="primary" className="w-full py-4 text-lg" onClick={handleStart}>
            Mulai Desain ({size})
          </Button>
        </div>

        {/* Simulasi Ukuran Interaktif Live */}
        <div className="lg:col-span-7">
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
        </div>
      </div>
    </div>
  );
}
