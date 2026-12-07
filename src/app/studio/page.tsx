'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Save, ShoppingCart } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { useCartStore } from '@/store/useCartStore';
import { useHydrated } from '@/lib/useHydrated';
import { Studio } from '@/components/studio/Studio';
import { OrderModal, type OrderSnapshot } from '@/components/studio/OrderModal';
import { countDesignObjects, exportDataUrl } from '@/lib/studioActions';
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
  const [orderSnapshot, setOrderSnapshot] = useState<OrderSnapshot | null>(null);
  const hydrated = useHydrated(useCartStore);
  const cartCount = useCartStore((s) => s.getItemCount());

  return (
    <div className="flex flex-col">
      {setupComplete && (
        <header className="h-16 flex items-center justify-between px-4 bg-[var(--color-paper)] border-b-[1.5px] border-[var(--color-border-warm)] shrink-0">
          <div className="flex items-center gap-4">
            <Link
              href="/shop"
              className="p-2 text-[var(--color-cocoa-70)] hover:text-[var(--color-cocoa)] hover:bg-[var(--color-cream)] rounded-full transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-heading font-bold text-lg text-[var(--color-cocoa)]">
                Untitled Design
              </h1>
              <p className="text-xs text-[var(--color-cocoa-70)]">Unsaved changes</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" className="gap-2">
              <Save className="w-4 h-4" />
              Save
            </Button>
            <Link
              href="/cart"
              aria-label="Open cart"
              className="relative p-2 text-[var(--color-cocoa-70)] hover:text-[var(--color-cocoa)] hover:bg-[var(--color-cream)] rounded-full transition-colors"
            >
              <ShoppingCart className="w-5 h-5" />
              {hydrated && cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[var(--color-peach-deep)] text-white text-[11px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
            <Button variant="primary" size="sm" className="gap-2" disabled={!canvas}
              onClick={() => {
                if (!canvas) return;
                setOrderSnapshot({
                  isEmpty: countDesignObjects(canvas) === 0,
                  preview: exportDataUrl(canvas, 1),
                });
              }}
            >
              Order this design
            </Button>
          </div>
        </header>
      )}

      <div className="p-4">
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
