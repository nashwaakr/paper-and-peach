'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Paintbrush, Ruler } from 'lucide-react';
import { SizeGuideVisualizer } from '@/components/SizeGuideVisualizer';
import { Button } from '@/components/ui/Button';
import type { StickerShape } from '@/store/useStudioStore';

const PRESET_SIZES = [25, 32, 33, 44, 58, 75];

export default function SizeGuidePage() {
  const [sizeMm, setSizeMm] = useState(32);
  const [shape, setShape] = useState<StickerShape>('round');

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-[var(--color-cocoa-70)] hover:text-[var(--color-peach-deep)]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Kembali ke Shop
        </Link>

        <Link href={`/studio?size=${sizeMm}mm&shape=${shape}`}>
          <Button variant="primary" size="sm" className="gap-2">
            <Paintbrush className="w-4 h-4" aria-hidden="true" />
            Desain {sizeMm}mm
          </Button>
        </Link>
      </div>

      <div className="mb-7">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--color-paper)] border border-[var(--color-border-warm)] text-xs font-bold text-[var(--color-peach-deep)] mb-3">
          <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
          Panduan Ukuran
        </div>
        <h1 className="text-3xl md:text-4xl font-heading font-bold text-[var(--color-cocoa)] mb-2">
          Cek Ukuran Asli Stiker &amp; Pin
        </h1>
        <p className="text-sm sm:text-base text-[var(--color-cocoa-70)] max-w-2xl">
          Masih ragu 32 mm atau 44 mm itu seberapa besar? Bandingkan langsung dengan koin Rp500, kartu ATM, casing HP, atau coba skala 1:1 di layarmu.
        </p>
      </div>

      <SizeGuideVisualizer
        selectedSizeMm={sizeMm}
        onSelectSizeMm={setSizeMm}
        selectedShape={shape}
        onSelectShape={setShape}
        presetSizes={PRESET_SIZES}
        allowCustomSlider
        showShapeControls
        showPresetButtons
        initialScene="compare"
      />

      <div className="mt-8 bg-[var(--color-paper)] rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-bold text-lg text-[var(--color-cocoa)]">
            Sudah pas dengan {sizeMm}mm ({(sizeMm / 10).toFixed(1)} cm)?
          </h2>
          <p className="text-sm text-[var(--color-cocoa-70)] mt-0.5">
            Masuk ke Studio, ukuran dan bentuk ini langsung terpasang otomatis.
          </p>
        </div>
        <Link href={`/studio?size=${sizeMm}mm&shape=${shape}`} className="w-full sm:w-auto shrink-0">
          <Button variant="primary" className="w-full sm:w-auto gap-2">
            <Paintbrush className="w-4 h-4" aria-hidden="true" />
            Buka di Studio ({sizeMm}mm)
          </Button>
        </Link>
      </div>
    </div>
  );
}
