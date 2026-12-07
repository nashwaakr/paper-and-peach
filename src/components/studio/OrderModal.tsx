'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Minus, Plus, CheckCircle2, Ruler } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { useCartStore, type CartItem } from '@/store/useCartStore';
import { mockProducts } from '@/lib/data';
import { formatPrice, getNextTier, getProduct, getUnitPrice } from '@/lib/pricing';
import { useHydrated } from '@/lib/useHydrated';
import { Button } from '@/components/ui/Button';
import { SizeGuideVisualizer } from '@/components/SizeGuideVisualizer';
import type { ProductFinish } from '@/types/product';

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const selectClass =
  'w-full px-4 py-3 rounded-[16px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa)] outline-none focus:border-[var(--color-peach-deep)]';

export interface OrderSnapshot {
  preview: string; // PNG desain saat tombol "Order" ditekan
  isEmpty: boolean; // true bila belum ada isi selain latar
}

/** Modal hanya dipasang saat dibuka, jadi state-nya selalu mulai dari awal. */
export function OrderModal({ snapshot, onClose }: { snapshot: OrderSnapshot | null; onClose: () => void }) {
  if (!snapshot) return null;
  return <OrderDialog snapshot={snapshot} onClose={onClose} />;
}

function OrderDialog({ snapshot, onClose }: { snapshot: OrderSnapshot; onClose: () => void }) {
  const { preview, isEmpty } = snapshot;
  const router = useRouter();
  const canvasConfig = useStudioStore((s) => s.canvasConfig);
  const studioProductId = useStudioStore((s) => s.productId);
  const addItem = useCartStore((s) => s.addItem);
  const cartReady = useHydrated(useCartStore);

  const [productId, setProductId] = useState(studioProductId ?? mockProducts[0].id);
  const [finishChoice, setFinishChoice] = useState<ProductFinish>('glossy');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [showSizePreview, setShowSizePreview] = useState(false);

  const parsedSizeMm = parseInt((canvasConfig.sizeLabel ?? '32mm').replace(/[^\d]/g, ''), 10) || 32;

  const product = getProduct(productId) ?? mockProducts[0];
  // Kalau produk berganti dan finishing lama tidak tersedia, pakai finishing pertama produk itu.
  const finish = product.finishes.includes(finishChoice) ? finishChoice : product.finishes[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unitPrice = getUnitPrice(product, quantity);
  const nextTier = getNextTier(product, quantity);

  const buildItem = (): CartItem => {
    return {
      id: newId(),
      productId: product.id,
      productName: product.name,
      category: product.category,
      shape: canvasConfig.shape,
      size: canvasConfig.sizeLabel ?? '',
      finish,
      quantity,
      pricePerUnit: unitPrice,
      designImageUrl: preview,
    };
  };

  const handleAdd = () => {
    addItem(buildItem());
    setAdded(true);
  };

  const handleCheckout = () => {
    addItem(buildItem());
    router.push('/checkout');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-cocoa)]/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Order your design"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[28px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-paper)] p-6 md:p-8 shadow-[var(--shadow-sticker)]"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-[var(--color-cocoa-70)] hover:bg-[var(--color-cream)]"
        >
          <X className="w-5 h-5" />
        </button>

        {added ? (
          <div className="flex flex-col items-center text-center py-8">
            <div className="w-20 h-20 bg-[var(--color-mint)] rounded-full flex items-center justify-center mb-5">
              <CheckCircle2 className="w-10 h-10 text-[var(--color-mint-deep)]" />
            </div>
            <h2 className="font-heading font-bold text-2xl text-[var(--color-cocoa)] mb-2">
              Added to your cart 🍑
            </h2>
            <p className="text-[var(--color-cocoa-70)] mb-8">
              {quantity}× {product.name} · {canvasConfig.sizeLabel} · {canvasConfig.shape}
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button variant="secondary" onClick={onClose}>Keep designing</Button>
              <Link href="/cart"><Button variant="primary">View cart &amp; checkout</Button></Link>
            </div>
          </div>
        ) : (
          <>
            <h2 className="font-heading font-bold text-2xl text-[var(--color-cocoa)] mb-6">
              Order your design
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="flex flex-col items-center gap-3">
                <div
                  className="w-full max-w-[260px] aspect-square rounded-[20px] border-[1.5px] border-[var(--color-border-warm)] p-3 flex items-center justify-center"
                  style={{
                    backgroundImage:
                      'conic-gradient(#f6ebe2 25%, #ffffff 0 50%, #f6ebe2 0 75%, #ffffff 0)',
                    backgroundSize: '20px 20px',
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="Your design preview" className="max-w-full max-h-full object-contain" />
                </div>
                <p className="text-sm text-[var(--color-cocoa-70)] capitalize">
                  {canvasConfig.shape} · {canvasConfig.sizeLabel}
                </p>
                <button
                  type="button"
                  onClick={() => setShowSizePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--color-cream)] border border-[var(--color-border-warm)] text-[var(--color-cocoa)] hover:border-[var(--color-peach-deep)] transition"
                >
                  <Ruler className="w-3.5 h-3.5 text-[var(--color-peach-deep)]" />
                  {showSizePreview ? 'Sembunyikan Simulasi Ukuran' : `Lihat Simulasi Ukuran (${canvasConfig.sizeLabel})`}
                </button>
              </div>

              <div className="flex flex-col gap-5">
                {isEmpty && (
                  <p className="text-sm rounded-[12px] bg-[var(--color-butter)] text-[var(--color-cocoa)] px-4 py-3">
                    Your design is still empty. Add a photo, text, or shape first.
                  </p>
                )}

                <div>
                  <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-2">Product</label>
                  <select className={selectClass} value={productId} onChange={(e) => setProductId(e.target.value)}>
                    {mockProducts.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-2">Finish</label>
                  <select
                    className={`${selectClass} capitalize`}
                    value={finish}
                    onChange={(e) => setFinishChoice(e.target.value as ProductFinish)}
                  >
                    {product.finishes.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--color-cocoa)] mb-2">Quantity</label>
                  <div className="inline-flex items-center gap-3 bg-[var(--color-cream)] rounded-full p-1 border-[1.5px] border-[var(--color-border-warm)]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--color-paper)]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      aria-label="Quantity"
                      inputMode="numeric"
                      value={quantity}
                      onChange={(e) => {
                        const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                        setQuantity(Number.isNaN(n) ? 1 : Math.min(999, Math.max(1, n)));
                      }}
                      className="w-12 text-center bg-transparent font-semibold text-[var(--color-cocoa)] outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => Math.min(999, q + 1))}
                      className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[var(--color-paper)]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {nextTier && (
                    <p className="text-xs text-[var(--color-peach-deep)] font-semibold mt-2">
                      Order {nextTier.minQty}+ and pay {formatPrice(nextTier.pricePerUnit)} each.
                    </p>
                  )}
                </div>

                <div className="border-t-[1.5px] border-[var(--color-border-warm)] pt-4 flex justify-between items-end">
                  <div className="text-sm text-[var(--color-cocoa-70)]">
                    {formatPrice(unitPrice)} × {quantity}
                  </div>
                  <div className="font-heading font-bold text-2xl text-[var(--color-peach-deep)]">
                    {formatPrice(unitPrice * quantity)}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button variant="secondary" className="flex-1" disabled={isEmpty || !cartReady} onClick={handleAdd}>
                    Add to cart
                  </Button>
                  <Button variant="primary" className="flex-1" disabled={isEmpty || !cartReady} onClick={handleCheckout}>
                    Checkout now
                  </Button>
                </div>
              </div>
            </div>

            {showSizePreview && (
              <div className="mt-6 pt-6 border-t-[1.5px] border-[var(--color-border-warm)]">
                <SizeGuideVisualizer
                  selectedSizeMm={parsedSizeMm}
                  selectedShape={canvasConfig.shape}
                  designPreviewUrl={preview}
                  allowCustomSlider={false}
                  showPresetButtons={false}
                  showShapeControls={false}
                  compact
                  initialScene="phone"
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
