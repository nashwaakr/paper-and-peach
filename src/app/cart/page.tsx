'use client';

import React from 'react';
import Link from 'next/link';
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { useHydrated } from '@/lib/useHydrated';
import { formatPrice } from '@/lib/pricing';
import { Button } from '@/components/ui/Button';

export default function CartPage() {
  const ready = useHydrated(useCartStore);
  const { items, removeItem, updateQuantity, getSubtotal } = useCartStore();

  const subtotal = getSubtotal();

  if (!ready) return <div className="min-h-[60vh]" />;

  if (items.length === 0) {
    return (
      <div className="w-full max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <div className="w-20 h-20 bg-[var(--surface)] border border-[var(--line)] rounded-full flex items-center justify-center mb-5">
          <ShoppingBag className="w-9 h-9 text-[var(--ink)]" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[var(--ink)] mb-2">
          Keranjang masih kosong
        </h1>
        <p className="text-sm sm:text-base text-[var(--mute)] mb-7 max-w-sm">
          Belum ada pin, stiker, atau hasil photobooth yang masuk ke keranjangmu.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/shop">
            <Button variant="primary">Lihat Katalog</Button>
          </Link>
          <Link href="/photobooth">
            <Button variant="secondary">Coba Photobooth</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 min-w-0">
      <div className="mb-7">
        <h1 className="text-3xl sm:text-4xl font-heading font-bold text-[var(--ink)] tracking-[-0.04em]">
          Keranjang Belanja
        </h1>
        <p className="text-sm text-[var(--mute)] mt-1">
          Cek lagi ukuran, jumlah, dan desainmu sebelum lanjut ke pengiriman.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 lg:gap-10">
        <div className="lg:col-span-2 flex flex-col gap-4 min-w-0">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row bg-[var(--surface)] p-4 sm:p-5 rounded-[20px] border border-[var(--line)] gap-4 sm:gap-5"
            >
              <div className="w-full sm:w-28 h-40 sm:h-28 bg-[var(--paper)] rounded-[14px] shrink-0 flex items-center justify-center border border-[var(--line)] p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.designImageUrl}
                  alt={item.productName}
                  className="max-w-full max-h-full object-contain"
                />
              </div>

              <div className="flex flex-col flex-1 justify-between min-w-0 gap-3">
                <div>
                  <div className="flex justify-between items-start gap-2 mb-1">
                    <h2 className="font-heading font-bold text-base sm:text-lg text-[var(--ink)] leading-snug">
                      {item.productName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-full flex items-center justify-center text-[var(--mute)] hover:text-[#B91C1C] hover:bg-[var(--paper)] transition-colors shrink-0"
                      aria-label={`Hapus ${item.productName}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--mute)] capitalize">
                    {item.size} · {item.shape} · {item.finish}
                  </p>
                </div>

                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div className="inline-flex items-center gap-1 bg-[var(--paper)] rounded-full p-1 border border-[var(--line)]">
                    <button
                      type="button"
                      aria-label={`Kurangi jumlah ${item.productName}`}
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface)] transition-colors"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <span className="font-semibold text-sm min-w-[28px] text-center text-[var(--ink)]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah jumlah ${item.productName}`}
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface)] transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="text-right ml-auto">
                    <p className="font-heading font-bold text-lg text-[var(--ink)]">
                      {formatPrice(item.pricePerUnit * item.quantity)}
                    </p>
                    <p className="text-xs text-[var(--mute)]">
                      {formatPrice(item.pricePerUnit)} / pcs
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/shop"
            className="self-start min-h-[44px] inline-flex items-center text-sm font-semibold text-[var(--ink)] hover:underline underline-offset-4"
          >
            + Tambah stiker atau pin lagi
          </Link>
        </div>

        <div className="lg:col-span-1 min-w-0">
          <div className="bg-[var(--surface)] p-5 sm:p-6 rounded-[22px] border border-[var(--line)] lg:sticky lg:top-20">
            <h2 className="font-heading font-bold text-xl text-[var(--ink)] mb-5">
              Ringkasan Belanja
            </h2>

            <div className="flex flex-col gap-3 mb-5 text-sm">
              <div className="flex justify-between text-[var(--mute)]">
                <span>Subtotal ({items.length} desain)</span>
                <span className="font-medium text-[var(--ink)]">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[var(--mute)]">
                <span>Ongkir</span>
                <span>Dipilih saat checkout</span>
              </div>
            </div>

            <div className="border-t border-[var(--line)] pt-5 mb-6">
              <div className="flex justify-between items-center">
                <span className="font-heading font-bold text-base text-[var(--ink)]">Total</span>
                <span className="font-heading font-bold text-2xl text-[var(--ink)]">
                  {formatPrice(subtotal)}
                </span>
              </div>
            </div>

            <Link href="/checkout" className="w-full block">
              <Button variant="primary" size="lg" className="w-full gap-2">
                <span>Lanjut ke Checkout</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
