'use client';
import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Package, Search, RefreshCw, Truck, MessageCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useOrderStore,
  ORDER_STATUS_LABEL,
  normalizeOrderStatus,
  type Order,
  type OrderStatus,
} from '@/store/useOrderStore';
import { useHydrated } from '@/lib/useHydrated';
import { formatPrice } from '@/lib/pricing';
import { buildWhatsAppLink } from '@/lib/whatsapp';

const PROGRESS_STEPS: OrderStatus[] = [
  'awaiting_payment',
  'processing',
  'in_production',
  'shipped',
  'completed',
];

function getBadgeVariant(status: OrderStatus): 'new' | 'best-seller' | 'eco' {
  if (status === 'shipped' || status === 'completed') return 'eco';
  if (status === 'cancelled') return 'best-seller';
  return 'new';
}

function OrderCard({ order }: { order: Order }) {
  const status = normalizeOrderStatus(order.status);
  const waLink = status === 'awaiting_payment' ? buildWhatsAppLink(order) : null;
  const activeIdx = PROGRESS_STEPS.indexOf(status);

  return (
    <div className="border-[1.5px] border-[var(--color-border-warm)] rounded-[20px] p-5 bg-[var(--color-cream)]">
      <div className="flex flex-wrap justify-between items-center mb-4 gap-4 border-b-[1.5px] border-[var(--color-border-warm)] pb-4">
        <div>
          <p className="text-xs text-[var(--color-cocoa-70)]">Nomor Pesanan</p>
          <p className="font-semibold font-mono text-[var(--color-cocoa)]">#{order.id}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--color-cocoa-70)]">Tanggal</p>
          <p className="font-semibold text-sm text-[var(--color-cocoa)]">
            {new Date(order.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--color-cocoa-70)]">Pemesan</p>
          <p className="font-semibold text-sm text-[var(--color-cocoa)]">{order.customer.name}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--color-cocoa-70)]">Total</p>
          <p className="font-semibold text-[var(--color-peach-deep)]">{formatPrice(order.total)}</p>
        </div>
        <Badge variant={getBadgeVariant(status)}>{ORDER_STATUS_LABEL[status]}</Badge>
      </div>

      {/* Status Progress Bar (scroll horizontal aman di HP 360px) */}
      {status !== 'cancelled' && (
        <div className="w-full overflow-x-auto pb-1 mb-5">
          <div className="grid grid-cols-5 gap-2 min-w-[360px]">
            {PROGRESS_STEPS.map((s, idx) => {
              const done = activeIdx >= idx;
              return (
                <div key={s} className="flex flex-col gap-1">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      done ? 'bg-[var(--ink)]' : 'bg-[var(--line)]'
                    }`}
                  />
                  <span
                    className={`text-[10px] sm:text-[11px] leading-tight ${
                      done ? 'text-[var(--ink)] font-semibold' : 'text-[var(--mute)]'
                    }`}
                  >
                    {ORDER_STATUS_LABEL[s]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {order.resi && (
        <div className="mb-4 px-4 py-3 rounded-[14px] bg-[var(--color-mint)]/50 border border-[var(--color-mint-deep)]/20 flex items-center gap-2 text-sm text-[var(--color-cocoa)]">
          <Truck className="w-4 h-4 text-[var(--color-mint-deep)] shrink-0" />
          <span>
            No. Resi ({order.shippingName}): <strong className="font-mono">{order.resi}</strong>
          </span>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {order.items.map((item, idx) => (
          <div key={item.id ?? idx} className="flex gap-4 items-center">
            <div className="w-16 h-16 bg-[var(--color-paper)] rounded-[12px] border-[1.5px] border-[var(--color-border-warm)] shrink-0 flex items-center justify-center p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.designFileUrl ?? item.thumbnail} alt="" className="max-w-full max-h-full object-contain" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[var(--color-cocoa)] truncate">{item.productName}</p>
              <p className="text-sm text-[var(--color-cocoa-70)] capitalize">
                {item.size} • {item.shape} • {item.finish} • Qty: {item.quantity}
              </p>
            </div>
            <p className="text-sm font-semibold text-[var(--color-cocoa)] shrink-0">
              {formatPrice(item.pricePerUnit * item.quantity)}
            </p>
          </div>
        ))}
      </div>

      {waLink && (
        <a
          href={waLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 min-h-[44px] px-4 mt-4 rounded-full bg-[#1B4B36] text-white text-xs sm:text-sm font-semibold hover:bg-[#143A29] transition-colors"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Konfirmasi ke Admin via WhatsApp</span>
        </a>
      )}
    </div>
  );
}

function OrderTrackingContent() {
  const searchParams = useSearchParams();
  const initialOrderId = searchParams.get('orderId') ?? '';

  const ordersReady = useHydrated(useOrderStore);
  const localOrders = useOrderStore((s) => s.orders);
  const syncOrders = useOrderStore((s) => s.syncOrders);

  const [lookupInput, setLookupInput] = useState(initialOrderId);
  const [lookupResults, setLookupResults] = useState<Order[] | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [searching, setSearching] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const syncLocalOrders = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    setSyncing(true);
    try {
      const res = await fetch(`/api/orders?ids=${encodeURIComponent(ids.join(','))}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: Order[] };
      if (data.orders) {
        syncOrders(data.orders);
      }
    } finally {
      setSyncing(false);
    }
  }, [syncOrders]);

  const localOrderIdsKey = localOrders.map((o) => o.id).join(',');

  useEffect(() => {
    if (!ordersReady || !localOrderIdsKey) return;
    let active = true;
    fetch(`/api/orders?ids=${encodeURIComponent(localOrderIdsKey)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { orders?: Order[] } | null) => {
        if (active && data?.orders) {
          syncOrders(data.orders);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [ordersReady, localOrderIdsKey, syncOrders]);

  const handleLookup = useCallback(async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) {
      setLookupResults(null);
      setLookupError('');
      return;
    }

    setSearching(true);
    setLookupError('');
    try {
      const cleanedId = query.replace(/^#/, '').toUpperCase();
      if (cleanedId.startsWith('PP-')) {
        const res = await fetch(`/api/orders/${encodeURIComponent(cleanedId)}`, { cache: 'no-store' });
        if (!res.ok) {
          setLookupResults([]);
          setLookupError(`Pesanan #${cleanedId} tidak ditemukan.`);
          return;
        }
        const data = (await res.json()) as { order: Order };
        setLookupResults([data.order]);
      } else {
        const res = await fetch(`/api/orders?phone=${encodeURIComponent(query)}`, { cache: 'no-store' });
        if (!res.ok) {
          setLookupResults([]);
          setLookupError('Gagal mencari pesanan. Coba lagi ya.');
          return;
        }
        const data = (await res.json()) as { orders: Order[] };
        setLookupResults(data.orders);
        if (data.orders.length === 0) {
          setLookupError('Tidak ditemukan pesanan dengan nomor WhatsApp tersebut.');
        }
      }
    } catch {
      setLookupError('Gagal terhubung ke server.');
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!initialOrderId) return;
    let active = true;
    const cleanedId = initialOrderId.trim().replace(/^#/, '').toUpperCase();
    fetch(`/api/orders/${encodeURIComponent(cleanedId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setLookupResults([]);
          setLookupError(`Pesanan #${cleanedId} tidak ditemukan.`);
          return;
        }
        const data = (await res.json()) as { order: Order };
        setLookupResults([data.order]);
        setLookupError('');
      })
      .catch(() => {
        if (active) setLookupError('Gagal terhubung ke server.');
      });
    return () => {
      active = false;
    };
  }, [initialOrderId]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-cocoa-70)] hover:text-[var(--color-peach-deep)] mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Kembali ke Beranda
      </Link>

      <div className="mb-7">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold text-[var(--ink)] mb-2">
          Lacak &amp; Riwayat Pesanan
        </h1>
        <p className="text-sm sm:text-base text-[var(--mute)] leading-relaxed">
          Cukup tulis <strong>Nomor Pesanan</strong> (mis. <code className="font-mono">PP-123456</code>) atau <strong>Nomor WhatsApp</strong> yang kamu pakai saat checkout untuk cek progres cetakmu.
        </p>
      </div>

      {/* Form Pelacakan */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLookup(lookupInput);
        }}
        className="bg-[var(--color-paper)] p-5 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] mb-8 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-[var(--color-cocoa-70)] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Masukkan Nomor Pesanan (PP-xxxxxx) atau Nomor WhatsApp..."
            className="w-full pl-11 pr-4 py-3 rounded-full border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa)] focus:outline-none focus:border-[var(--color-peach-deep)]"
          />
        </div>
        <Button type="submit" variant="primary" disabled={searching}>
          {searching ? 'Mencari…' : 'Lacak Pesanan'}
        </Button>
      </form>

      {/* Hasil Pencarian */}
      {lookupResults !== null && (
        <div className="bg-[var(--color-paper)] p-6 rounded-[24px] border-[1.5px] border-[var(--color-peach)] mb-8">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-heading font-bold text-xl text-[var(--color-cocoa)]">Hasil Pelacakan</h2>
            <button
              type="button"
              onClick={() => {
                setLookupResults(null);
                setLookupError('');
                setLookupInput('');
              }}
              className="text-sm font-semibold text-[var(--color-cocoa-70)] hover:text-[var(--color-cocoa)]"
            >
              Tutup
            </button>
          </div>
          {lookupError && <p className="text-sm text-[var(--color-berry)]">{lookupError}</p>}
          <div className="flex flex-col gap-4">
            {lookupResults.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </div>
      )}

      {/* Riwayat Pesanan dari Perangkat Ini */}
      <div className="bg-[var(--color-paper)] p-6 md:p-8 rounded-[24px] border-[1.5px] border-[var(--color-border-warm)] shadow-sm">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[var(--color-peach-deep)]" />
            <h2 className="font-heading font-bold text-2xl text-[var(--color-cocoa)]">
              Pesanan di Perangkat Ini
            </h2>
          </div>
          {localOrders.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              className="gap-2"
              disabled={syncing}
              onClick={() => syncLocalOrders(localOrders.map((o) => o.id))}
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              Perbarui Status
            </Button>
          )}
        </div>

        {ordersReady && localOrders.length === 0 && (
          <div className="flex flex-col items-center text-center py-12">
            <p className="text-[var(--color-cocoa-70)] mb-6">
              Belum ada pesanan yang dibuat dari browser ini.
            </p>
            <Link href="/shop">
              <Button variant="primary">Mulai Mendesain</Button>
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-4">
          {localOrders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <OrderTrackingContent />
    </Suspense>
  );
}
