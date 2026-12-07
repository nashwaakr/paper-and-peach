'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Ruler, ChevronDown, ChevronUp, Paintbrush } from 'lucide-react';
import { SizeGuideVisualizer } from '@/components/SizeGuideVisualizer';
import { Button } from '@/components/ui/Button';
import type { StickerShape } from '@/store/useStudioStore';

export function ShopSizeGuideBanner() {
  const [open, setOpen] = useState(false);
  const [sizeMm, setSizeMm] = useState(32);
  const [shape, setShape] = useState<StickerShape>('round');

  return (
    <div className="mb-8">
      <div className="bg-[var(--color-paper)] rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] p-4 md:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-[16px] bg-[var(--color-peach-soft)] border border-[var(--color-peach)] flex items-center justify-center shrink-0">
            <Ruler className="w-5 h-5 text-[var(--color-peach-deep)]" />
          </div>
          <div>
            <h2 className="font-heading font-bold text-base md:text-lg text-[var(--color-cocoa)]">
              Bingung seberapa besar 25mm, 32mm, 44mm, atau 58mm?
            </h2>
            <p className="text-xs md:text-sm text-[var(--color-cocoa-70)]">
              Coba simulasi ukuran interaktif dengan Koin Rp500, Kartu ATM, Casing HP &amp; Laptop.
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          className="gap-2 shrink-0 w-full sm:w-auto"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <>
              Tutup Simulasi <ChevronUp className="w-4 h-4" />
            </>
          ) : (
            <>
              Lihat Simulasi Ukuran <ChevronDown className="w-4 h-4" />
            </>
          )}
        </Button>
      </div>

      {open && (
        <div className="mt-4 animate-in fade-in">
          <SizeGuideVisualizer
            selectedSizeMm={sizeMm}
            onSelectSizeMm={setSizeMm}
            selectedShape={shape}
            onSelectShape={setShape}
            presetSizes={[25, 32, 33, 44, 58, 75]}
            allowCustomSlider
            showShapeControls
            showPresetButtons
            initialScene="compare"
          />
          <div className="mt-3 flex justify-end">
            <Link href={`/studio?size=${sizeMm}mm&shape=${shape}`}>
              <Button variant="primary" size="sm" className="gap-2">
                <Paintbrush className="w-4 h-4" />
                Desain Langsung Ukuran {sizeMm}mm
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
