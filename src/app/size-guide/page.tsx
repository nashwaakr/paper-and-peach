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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cocoa-70)] hover:text-[var(--color-peach-deep)]"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Shop
        </Link>

        <Link href={`/studio?size=${sizeMm}mm&shape=${shape}`}>
          <Button variant="primary" size="sm" className="gap-2">
            <Paintbrush className="w-4 h-4" />
            Desain Ukuran {sizeMm}mm
          </Button>
        </Link>
      </div>

      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--color-paper)] border border-[var(--color-border-warm)] text-xs font-bold text-[var(--color-peach-deep)] mb-3">
          <Ruler className="w-3.5 h-3.5" />
          Panduan Ukuran Interaktif
        </div>
        <h1 className="text-3xl md:text-4xl font-heading font-bold text-[var(--color-cocoa)] mb-2">
          Bayangkan Ukuran Stiker &amp; Pin Secara Nyata
        </h1>
        <p className="text-[var(--color-cocoa-70)] max-w-2xl">
          Masih bingung seberapa besar 25mm, 32mm, 33mm, 44mm, atau 58mm? Pilih ukuran di bawah, bandingkan langsung dengan Koin Rp500, Kartu ATM, Casing HP, Laptop 13&quot;, atau coba mode <strong>Ukuran Asli 1:1</strong> di layarmu.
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

      <div className="mt-8 bg-[var(--color-paper)] rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-bold text-lg text-[var(--color-cocoa)]">
            Sudah pas dengan ukuran {sizeMm}mm ({(sizeMm / 10).toFixed(1)} cm)?
          </h2>
          <p className="text-sm text-[var(--color-cocoa-70)]">
            Langsung masuk ke Design Studio dengan ukuran &amp; bentuk ini sudah terpilih otomatis.
          </p>
        </div>
        <Link href={`/studio?size=${sizeMm}mm&shape=${shape}`} className="w-full sm:w-auto shrink-0">
          <Button variant="primary" className="w-full sm:w-auto gap-2">
            <Paintbrush className="w-4 h-4" />
            Mulai Desain ({sizeMm}mm)
          </Button>
        </Link>
      </div>
    </div>
  );
}
