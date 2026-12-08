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

  return (
    <div className="flex flex-col w-full max-w-full min-w-0">
      {setupComplete && (
        <header className="min-h-16 flex flex-wrap items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-[var(--surface)] border-b border-[var(--line)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/shop"
              aria-label="Kembali ke katalog"
              className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="font-heading font-bold text-base sm:text-lg text-[var(--ink)] truncate">
                Studio Desain
              </h1>
              <p className="text-xs text-[var(--mute)] capitalize truncate">
                {canvasConfig.shape} · {canvasConfig.sizeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              disabled={!canvas}
              onClick={() => canvas && exportPng(canvas)}
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Simpan PNG</span>
            </Button>

            <Link
              href="/cart"
              aria-label={`Buka keranjang, ${hydrated ? cartCount : 0} item`}
              className="relative w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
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
              disabled={!canvas}
              onClick={() => {
                if (!canvas) return;
                setOrderSnapshot({
                  isEmpty: countDesignObjects(canvas) === 0,
                  preview: exportDataUrl(canvas, 1),
                });
              }}
            >
              Pesan Desain
            </Button>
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
