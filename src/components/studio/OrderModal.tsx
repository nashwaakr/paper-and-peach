'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X, Minus, Plus, CheckCircle2, Ruler, ChevronDown } from 'lucide-react';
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
  'w-full min-h-[44px] px-4 py-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]';

export interface OrderSnapshot {
  preview: string;
  isEmpty: boolean;
}

export function OrderModal({
  snapshot,
  onClose,
}: {
  snapshot: OrderSnapshot | null;
  onClose: () => void;
}) {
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

  const isA5 = canvasConfig.mode === 'a5-sheet';

  const [productId, setProductId] = useState(
    isA5 ? 'sticker-sheet' : (studioProductId ?? mockProducts[0].id)
  );
  const [finishChoice, setFinishChoice] = useState<ProductFinish>('glossy');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [showSizePreview, setShowSizePreview] = useState(false);
  const sizePreviewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSizePreview) return;
    const frame = requestAnimationFrame(() => {
      sizePreviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [showSizePreview]);

  const parsedSizeMm =
    parseInt((canvasConfig.sizeLabel ?? '32mm').replace(/[^\d]/g, ''), 10) || 32;

  const product = getProduct(productId) ?? mockProducts[0];
  const finish = product.finishes.includes(finishChoice)
    ? finishChoice
    : product.finishes[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unitPrice = getUnitPrice(product, quantity);
  const nextTier = getNextTier(product, quantity);

  const buildItem = (): CartItem => ({
    id: newId(),
    itemType: 'custom_print',
    productId: product.id,
    productName: product.name,
    category: product.category,
    shape: isA5 ? 'sheet' : canvasConfig.shape,
    size: isA5 ? 'A5 (5 Stiker)' : (canvasConfig.sizeLabel ?? ''),
    finish,
    quantity,
    pricePerUnit: unitPrice,
    designImageUrl: preview,
  });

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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/45"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pesan desain ini"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7"
      >
        <button
          type="button"
          aria-label="Tutup jendela pesan"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-[var(--paper)] border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {added ? (
          <div className="flex flex-col items-center text-center py-6">
            <div className="w-16 h-16 bg-[#DCEEE5] rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-[#1B4B36]" aria-hidden="true" />
            </div>
            <h2 className="font-heading font-bold text-2xl text-[var(--ink)] mb-2">
              Sudah masuk ke keranjang
            </h2>
            <p className="text-sm text-[var(--mute)] mb-7">
              {quantity}x {product.name} ·{' '}
              {isA5 ? 'Lembar A5 (5 Stiker)' : `${canvasConfig.sizeLabel} · ${canvasConfig.shape}`}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button variant="secondary" onClick={onClose}>
                Lanjut Edit
              </Button>
              <Link href="/cart">
                <Button variant="primary" className="w-full sm:w-auto">
                  Lihat Keranjang
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <h2 className="font-heading font-bold text-2xl text-[var(--ink)] mb-5 pr-10">
              Siap Cetak Desainmu
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col items-center gap-3 md:order-1">
                <div
                  className={
                    isA5
                      ? 'w-full max-w-[196px] aspect-[148/210] rounded-[14px] border border-[var(--line)] bg-white p-2 flex items-center justify-center shadow-[0_8px_20px_-10px_rgba(20,20,20,0.18)]'
                      : 'w-full max-w-[240px] aspect-square rounded-[18px] border border-[var(--line)] p-3 flex items-center justify-center'
                  }
                  style={
                    isA5
                      ? undefined
                      : {
                          backgroundImage:
                            'conic-gradient(#EBE6DB 25%, #FBFAF6 0 50%, #EBE6DB 0 75%, #FBFAF6 0)',
                          backgroundSize: '20px 20px',
                        }
                  }
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Pratinjau desain"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <p className="text-sm text-[var(--mute)] text-center">
                  {isA5
                    ? 'Lembar A5 · 148 × 210 mm (5 Stiker)'
                    : `${canvasConfig.shape} · ${canvasConfig.sizeLabel}`}
                </p>
                {isA5 ? (
                  <p className="text-xs text-[var(--mute)] bg-[var(--paper)] border border-[var(--line)] rounded-[14px] px-3.5 py-2.5 text-center leading-relaxed max-w-[250px]">
                    Kertas A5 (14,8 × 21,0 cm), setengah ukuran A4. Garis bantu putus-putus tidak ikut tercetak.
                  </p>
                ) : (
                  <button
                    type="button"
                    aria-expanded={showSizePreview}
                    aria-controls="order-size-preview"
                    onClick={() => setShowSizePreview((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full text-xs font-semibold border transition-colors ${
                      showSizePreview
                        ? 'bg-[var(--ink)] border-[var(--ink)] text-white'
                        : 'bg-[var(--paper)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {showSizePreview
                        ? 'Tutup Perbandingan Ukuran'
                        : `Cek Ukuran Asli (${canvasConfig.sizeLabel})`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showSizePreview ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              {!isA5 && showSizePreview && (
                <div
                  id="order-size-preview"
                  ref={sizePreviewRef}
                  className="md:col-span-2 md:order-3 pt-4 md:pt-6 border-t border-[var(--line)] animate-fade-up"
                >
                  <SizeGuideVisualizer
                    selectedSizeMm={parsedSizeMm}
                    selectedShape={canvasConfig.shape}
                    designPreviewUrl={preview}
                    allowCustomSlider={false}
                    showPresetButtons={false}
                    showShapeControls={false}
                    compact
                    initialScene="coin"
                  />
                </div>
              )}

              <div className="flex flex-col gap-4 md:order-2">
                {isEmpty && (
                  <p className="text-xs sm:text-sm rounded-[12px] bg-[#FFE066] text-[#141414] px-4 py-3 font-medium">
                    Kanvas masih kosong. Tambahkan foto, teks, atau bentuk dulu ya.
                  </p>
                )}

                <div>
                  <label
                    htmlFor="order-modal-product"
                    className="block text-xs sm:text-sm font-semibold text-[var(--ink)] mb-1.5"
                  >
                    Jenis Produk
                  </label>
                  <select
                    id="order-modal-product"
                    className={selectClass}
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                  >
                    {mockProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="order-modal-finish"
                    className="block text-xs sm:text-sm font-semibold text-[var(--ink)] mb-1.5"
                  >
                    Laminasi
                  </label>
                  <select
                    id="order-modal-finish"
                    className={`${selectClass} capitalize`}
                    value={finish}
                    onChange={(e) => setFinishChoice(e.target.value as ProductFinish)}
                  >
                    {product.finishes.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs sm:text-sm font-semibold text-[var(--ink)] mb-1.5">
                    Jumlah
                  </span>
                  <div className="inline-flex items-center gap-2 bg-[var(--paper)] rounded-full p-1 border border-[var(--line)]">
                    <button
                      type="button"
                      aria-label="Kurangi jumlah"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--surface)]"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <input
                      aria-label="Jumlah pesanan"
                      inputMode="numeric"
                      value={quantity}
                      onChange={(e) => {
                        const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                        setQuantity(Number.isNaN(n) ? 1 : Math.min(999, Math.max(1, n)));
                      }}
                      className="w-12 text-center bg-transparent font-semibold text-[var(--ink)] outline-none"
                    />
                    <button
                      type="button"
                      aria-label="Tambah jumlah"
                      onClick={() => setQuantity((q) => Math.min(999, q + 1))}
                      className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--surface)]"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {nextTier && (
                    <p className="text-xs text-[var(--mute)] mt-2">
                      Pesan {nextTier.minQty}+ pcs jadi {formatPrice(nextTier.pricePerUnit)} per pcs.
                    </p>
                  )}
                </div>

                <div className="border-t border-[var(--line)] pt-4 flex justify-between items-end">
                  <div className="text-sm text-[var(--mute)]">
                    {formatPrice(unitPrice)} x {quantity}
                  </div>
                  <div className="font-heading font-bold text-2xl text-[var(--ink)]">
                    {formatPrice(unitPrice * quantity)}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={isEmpty || !cartReady}
                    onClick={handleAdd}
                  >
                    Masuk Keranjang
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    disabled={isEmpty || !cartReady}
                    onClick={handleCheckout}
                  >
                    Checkout Sekarang
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
