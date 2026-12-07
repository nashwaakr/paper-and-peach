'use client';
import React from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, RotateCw, ShoppingBag, X } from 'lucide-react';
import type { HomeCatalogItem } from '@/lib/homeCatalog';
import { formatPrice } from '@/lib/pricing';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface FocusDetailPanelProps {
  item: HomeCatalogItem;
  index: number;
  total: number;
  isCoverOpen: boolean;
  onToggleCover: () => void;
  onQuickAddCart: (item: HomeCatalogItem, buttonEl: HTMLButtonElement | null) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function FocusDetailPanel({
  item,
  index,
  total,
  isCoverOpen,
  onToggleCover,
  onQuickAddCart,
  onPrev,
  onNext,
  onClose,
}: FocusDetailPanelProps) {
  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label={`Detail ${item.title}`}
      className="fixed z-30 bottom-4 inset-x-3 md:inset-x-auto md:bottom-auto md:right-8 lg:right-14 md:top-1/2 md:-translate-y-1/2 md:w-[400px] lg:w-[436px] max-h-[54dvh] md:max-h-[78dvh] overflow-y-auto rounded-[20px] bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow-card-hover)] p-5 md:p-7"
    >
      {/* Header */}
      <div className="animate-fade-up flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Badge variant={item.category === 'photobooth' ? 'eco' : item.category === 'stickers' ? 'new' : 'neutral'}>
            {item.categoryLabel}
          </Badge>
          <span className="text-xs font-medium text-[var(--mute)]">
            {index + 1} / {total}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup tampilan detail"
          className="w-11 h-11 rounded-full bg-[var(--paper)] border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Title & Description */}
      <h2 className="animate-fade-up delay-75 font-heading font-semibold text-2xl md:text-[32px] text-[var(--ink)] leading-[1.02] tracking-[-0.04em]">
        {item.title}
      </h2>

      <p className="animate-fade-up delay-150 text-sm text-[var(--mute)] leading-relaxed mt-3">
        {item.description}
      </p>

      {/* Hairline Metadata */}
      <dl className="animate-fade-up delay-200 grid grid-cols-3 gap-3 mt-5 py-4 border-y border-[var(--line)] text-xs">
        <div>
          <dt className="text-[var(--mute)]">Ukuran</dt>
          <dd className="font-heading font-semibold text-sm text-[var(--ink)] mt-0.5">
            {item.sizeLabel}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--mute)]">Laminasi</dt>
          <dd className="font-heading font-semibold text-sm text-[var(--ink)] capitalize mt-0.5">
            {item.finish}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--mute)]">Harga</dt>
          <dd className="font-heading font-semibold text-sm text-[var(--ink)] mt-0.5">
            {item.priceSummary}
          </dd>
        </div>
      </dl>

      {/* Real Pricing Tiers */}
      {item.tiers.length > 0 && (
        <div className="animate-fade-up delay-250 mt-4">
          <p className="text-xs font-medium text-[var(--mute)] mb-1.5">Harga grosir per pcs</p>
          <div className="flex flex-wrap gap-1.5">
            {item.tiers.map((tier) => (
              <span
                key={tier.qtyLabel}
                className="px-2.5 py-1 rounded-[8px] bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
              >
                {tier.qtyLabel}: {formatPrice(tier.price)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="animate-fade-up delay-300 mt-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-2">
          <Link href={item.actionHref} className="flex-1 min-w-[160px] group">
            <Button variant="primary" className="w-full gap-2">
              <span>{item.actionLabel}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:-rotate-45"
                aria-hidden="true"
              />
            </Button>
          </Link>

          <Button
            variant="secondary"
            onClick={onToggleCover}
            className="gap-2"
            aria-pressed={isCoverOpen}
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            <span>{isCoverOpen ? 'Lihat Sisi Depan' : 'Lihat Sisi Belakang'}</span>
          </Button>
        </div>

        {item.canQuickAdd && (
          <Button
            variant="secondary"
            className="w-full gap-2"
            onClick={(e) => onQuickAddCart(item, e.currentTarget)}
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Contoh ke Keranjang</span>
          </Button>
        )}
      </div>

      {/* Prev / Next Footer */}
      <div className="mt-5 pt-4 border-t border-[var(--line)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        <span className="hidden sm:inline text-[11px] text-[var(--mute)]">
          Panah kiri/kanan · Esc tutup
        </span>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
        >
          <span>Berikutnya</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
