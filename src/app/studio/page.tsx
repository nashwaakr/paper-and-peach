'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Download, ShoppingCart } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { useCartStore } from '@/store/useCartStore';
import { useHydrated } from '@/lib/useHydrated';
import { Studio } from '@/components/studio/Studio';
import { OrderModal, type OrderSnapshot } from '@/components/studio/OrderModal';
import { countDesignObjects, exportDataUrl, exportPng } from '@/lib/studioActions';
import { Button } from '@/components/ui/Button';

/** Membaca ?product=... dari halaman shop dan menyimpannya di store studio. */
function ProductParamSync() {
  const params = useSearchParams();
  const setProductId = useStudioStore((s) => s.setProductId);
  const product = params.get('product');
  useEffect(() => {
    if (product) setProductId(product);
  }, [product, setProductId]);
  return null;
}

function StudioPage() {
  const setupComplete = useStudioStore((s) => s.setupComplete);
  const canvas = useStudioStore((s) => s.canvas);
  const canvasConfig = useStudioStore((s) => s.canvasConfig);
  const [orderSnapshot, setOrderSnapshot] = useState<OrderSnapshot | null>(null);
  const hydrated = useHydrated(useCartStore);
  const cartCount = useCartStore((s) => s.getItemCount());

  const isA5 = canvasConfig.mode === 'a5-sheet';
  const shapeLabel =
    canvasConfig.shape === 'round'
      ? 'Bulat'
      : canvasConfig.shape === 'square'
        ? 'Kotak'
        : 'Hati';

  return (
    <div className="flex flex-col w-full max-w-full min-w-0 overflow-x-clip">
      {setupComplete && (
        <header className="w-full max-w-full bg-[var(--surface)] border-b border-[var(--line)] px-3 sm:px-5 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href="/shop"
                aria-label="Kembali ke katalog"
                className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </Link>
              <div className="min-w-0">
                <h1 className="font-heading font-bold text-sm sm:text-lg text-[var(--ink)] leading-tight truncate">
                  Studio Desain
                </h1>
                <p className="text-[11px] sm:text-xs text-[var(--mute)] truncate">
                  {isA5 ? 'Lembar A5 · 148 × 210 mm (5 Stiker)' : `${shapeLabel} · ${canvasConfig.sizeLabel}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label="Simpan PNG"
                title="Simpan PNG"
                disabled={!canvas}
                onClick={() =>
                  canvas &&
                  exportPng(canvas, isA5 ? 'paper-and-peach-a5-5-stiker' : 'paper-and-peach-sticker')
                }
                className="min-w-[44px] min-h-[44px] px-2.5 sm:px-3.5 rounded-full border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)] inline-flex items-center justify-center gap-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Simpan PNG</span>
              </button>

              <Link
                href="/cart"
                aria-label={`Buka keranjang, ${hydrated ? cartCount : 0} item`}
                className="relative w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] transition-colors shrink-0"
              >
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                {hydrated && cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[var(--ink)] text-white text-[11px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>

              <Button
                variant="primary"
                size="sm"
                className="px-3.5 sm:px-5 text-xs sm:text-sm shrink-0"
                disabled={!canvas}
                onClick={() => {
                  if (!canvas) return;
                  setOrderSnapshot({
                    isEmpty: countDesignObjects(canvas) === 0,
                    preview: exportDataUrl(canvas, 1),
                  });
                }}
              >
                Pesan
              </Button>
            </div>
          </div>
        </header>
      )}

      <div className="p-3 sm:p-4 w-full max-w-full min-w-0">
        <Studio />
      </div>

      <OrderModal snapshot={orderSnapshot} onClose={() => setOrderSnapshot(null)} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProductParamSync />
      <StudioPage />
    </Suspense>
  );
}
