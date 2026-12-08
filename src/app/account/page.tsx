'use client';
import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Package, Search, RefreshCw, Truck, MessageCircle, ArrowLeft, Check } from 'lucide-react';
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

const PROGRESS_STEPS: { id: OrderStatus; shortLabel: string }[] = [
  { id: 'awaiting_payment', shortLabel: 'Menunggu Bayar' },
  { id: 'processing', shortLabel: 'Diproses' },
  { id: 'in_production', shortLabel: 'Produksi' },
  { id: 'shipped', shortLabel: 'Dikirim' },
  { id: 'completed', shortLabel: 'Selesai' },
];

function getBadgeVariant(status: OrderStatus): 'new' | 'best-seller' | 'eco' {
  if (status === 'shipped' || status === 'completed') return 'eco';
  if (status === 'cancelled') return 'best-seller';
  return 'new';
}

function OrderCard({ order }: { order: Order }) {
  const status = normalizeOrderStatus(order.status);
  const waLink = status === 'awaiting_payment' ? buildWhatsAppLink(order) : null;
  const activeIdx = PROGRESS_STEPS.findIndex((s) => s.id === status);

  return (
    <article className="w-full max-w-full min-w-0 overflow-hidden border border-[var(--line)] rounded-[18px] p-4 sm:p-5 bg-[var(--paper)]">
      {/* Header Kartu: Grid 2 kolom di HP agar muat 100% tanpa terpotong */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between gap-3 pb-4 mb-4 border-b border-[var(--line)]">
        <div className="min-w-0">
          <p className="text-[11px] text-[var(--mute)]">Nomor Pesanan</p>
          <p className="font-semibold font-mono text-sm text-[var(--ink)] break-all">
            #{order.id}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[var(--mute)]">Tanggal</p>
          <p className="font-semibold text-xs sm:text-sm text-[var(--ink)]">
            {new Date(order.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[var(--mute)]">Pemesan</p>
          <p className="font-semibold text-xs sm:text-sm text-[var(--ink)] break-words">
            {order.customer.name}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[var(--mute)]">Total</p>
          <p className="font-heading font-bold text-sm sm:text-base text-[var(--ink)]">
            {formatPrice(order.total)}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 pt-1 sm:pt-0">
          <Badge variant={getBadgeVariant(status)}>{ORDER_STATUS_LABEL[status]}</Badge>
        </div>
      </div>

      {/* Stepper Status Produksi: Vertikal ringkas di HP, 5 kolom horizontal di layar >= sm */}
      {status !== 'cancelled' && (
        <div className="mb-5">
          {/* Mobile Compact Stepper (< sm): 0 horizontal overflow */}
          <div className="sm:hidden flex flex-col gap-1.5 rounded-[14px] bg-[var(--surface)] border border-[var(--line)] p-3">
            {PROGRESS_STEPS.map((s, idx) => {
              const done = activeIdx > idx;
              const current = activeIdx === idx;
              return (
                <div key={s.id} className="flex items-center gap-2.5 text-xs">
                  <span
                    aria-hidden="true"
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                      done
                        ? 'bg-[#1B4B36] text-white'
                        : current
                          ? 'bg-[#141414] text-white'
                          : 'bg-[var(--paper)] border border-[var(--line)] text-[var(--mute)]'
                    }`}
                  >
                    {done ? <Check className="w-3 h-3" /> : idx + 1}
                  </span>
                  <span
                    className={`flex-1 min-w-0 truncate ${
                      done || current
                        ? 'text-[var(--ink)] font-semibold'
                        : 'text-[var(--mute)]'
                    }`}
                  >
                    {ORDER_STATUS_LABEL[s.id]}
                  </span>
                  {current && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFE066] text-[#141414] text-[10px] font-semibold shrink-0">
                      Saat Ini
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop 5-Column Horizontal Stepper (>= sm) */}
          <div className="hidden sm:grid sm:grid-cols-5 sm:gap-2">
            {PROGRESS_STEPS.map((s, idx) => {
              const done = activeIdx >= idx;
              return (
                <div key={s.id} className="flex flex-col gap-1 min-w-0">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      done ? 'bg-[var(--ink)]' : 'bg-[var(--line)]'
                    }`}
                  />
                  <span
                    className={`text-[11px] leading-tight truncate ${
                      done ? 'text-[var(--ink)] font-semibold' : 'text-[var(--mute)]'
                    }`}
                  >
                    {s.shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {order.resi && (
        <div className="mb-4 px-3.5 py-2.5 rounded-[12px] bg-[#DCEEE5] border border-[#141414]/15 flex items-start gap-2 text-xs sm:text-sm text-[var(--ink)]">
          <Truck className="w-4 h-4 text-[#1B4B36] shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 break-words">
            No. Resi ({order.shippingName}):{' '}
            <strong className="font-mono break-all">{order.resi}</strong>
          </span>
        </div>
      )}

      {/* Daftar Item Pesanan: Rapi di 360px tanpa mendorong lebar kartu */}
      <div className="flex flex-col gap-3">
        {order.items.map((item, idx) => (
          <div
            key={item.id ?? idx}
            className="flex items-start sm:items-center gap-3 min-w-0 rounded-[12px] bg-[var(--surface)] border border-[var(--line)] p-2.5 sm:p-3"
          >
            <div className="w-14 h-14 bg-[var(--paper)] rounded-[10px] border border-[var(--line)] shrink-0 flex items-center justify-center p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.designFileUrl ?? item.thumbnail}
                alt={item.productName}
                className="max-w-full max-h-full object-contain"
              />
            </div>

            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs sm:text-sm text-[var(--ink)] break-words">
                {item.productName}
              </p>
              <p className="text-[11px] sm:text-xs text-[var(--mute)] capitalize break-words mt-0.5">
                {item.size} · {item.shape} · {item.finish} · x{item.quantity}
              </p>
              <p className="sm:hidden text-xs font-bold text-[var(--ink)] mt-1">
                {formatPrice(item.pricePerUnit * item.quantity)}
              </p>
            </div>

            <p className="hidden sm:block text-sm font-bold text-[var(--ink)] shrink-0">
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
          className="mt-4 w-full min-h-[48px] px-4 rounded-full bg-[#1B4B36] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#143A29] transition-colors"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Konfirmasi ke Admin via WhatsApp</span>
        </a>
      )}
    </article>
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
        const res = await fetch(`/api/orders/${encodeURIComponent(cleanedId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setLookupResults([]);
          setLookupError(`Pesanan #${cleanedId} tidak ditemukan.`);
          return;
        }
        const data = (await res.json()) as { order: Order };
        setLookupResults([data.order]);
      } else {
        const res = await fetch(`/api/orders?phone=${encodeURIComponent(query)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setLookupResults([]);
          setLookupError('Gagal mencari pesanan. Coba lagi ya.');
          return;
        }
        const data = (await res.json()) as { orders: Order[] };
        setLookupResults(data.orders);
        if (data.orders.length === 0) {
          setLookupError('Tidak ditemukan pesanan dengan nomor WhatsApp itu.');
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
    <div className="w-full max-w-4xl mx-auto px-3.5 sm:px-6 lg:px-8 py-7 sm:py-10 min-w-0 overflow-hidden">
      <Link
        href="/"
        className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-[var(--mute)] hover:text-[var(--ink)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Kembali ke Beranda
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold text-[var(--ink)] tracking-[-0.04em] mb-2">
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
        className="w-full max-w-full min-w-0 bg-[var(--surface)] p-4 sm:p-5 rounded-[20px] border border-[var(--line)] mb-6 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1 min-w-0">
          <label htmlFor="track-order-input" className="sr-only">
            Nomor pesanan atau nomor WhatsApp
          </label>
          <Search
            className="w-4 h-4 text-[var(--mute)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="track-order-input"
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Nomor pesanan (PP-xxxxxx) atau No. WA"
            className="w-full min-w-0 min-h-[44px] pl-10 pr-4 py-2.5 rounded-full border border-[var(--line)] bg-[var(--paper)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:border-[var(--ink)]"
          />
        </div>
        <Button type="submit" variant="primary" className="w-full sm:w-auto shrink-0" disabled={searching}>
          {searching ? 'Mencari...' : 'Lacak Pesanan'}
        </Button>
      </form>

      {/* Hasil Pencarian */}
      {lookupResults !== null && (
        <section className="w-full max-w-full min-w-0 overflow-hidden bg-[var(--surface)] p-4 sm:p-6 rounded-[20px] border border-[var(--ink)] mb-6">
          <div className="flex justify-between items-center gap-2 mb-4">
            <h2 className="font-heading font-bold text-lg sm:text-xl text-[var(--ink)]">
              Hasil Pelacakan
            </h2>
            <button
              type="button"
              onClick={() => {
                setLookupResults(null);
                setLookupError('');
                setLookupInput('');
              }}
              className="min-h-[44px] px-3 rounded-full text-xs sm:text-sm font-semibold text-[var(--mute)] hover:text-[var(--ink)]"
            >
              Tutup
            </button>
          </div>
          {lookupError && (
            <p role="alert" className="text-xs sm:text-sm font-medium text-[#B91C1C]">
              {lookupError}
            </p>
          )}
          <div className="flex flex-col gap-4 min-w-0">
            {lookupResults.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {/* Riwayat Pesanan dari Perangkat Ini */}
      <section className="w-full max-w-full min-w-0 overflow-hidden bg-[var(--surface)] p-4 sm:p-6 md:p-7 rounded-[20px] border border-[var(--line)]">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div className="flex items-center gap-2 min-w-0">
            <Package className="w-5 h-5 text-[var(--ink)] shrink-0" aria-hidden="true" />
            <h2 className="font-heading font-bold text-lg sm:text-2xl text-[var(--ink)] truncate">
              Pesanan di Perangkat Ini
            </h2>
          </div>
          {localOrders.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              className="gap-2 shrink-0"
              disabled={syncing}
              onClick={() => syncLocalOrders(localOrders.map((o) => o.id))}
            >
              <RefreshCw
                className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Perbarui Status</span>
            </Button>
          )}
        </div>

        {ordersReady && localOrders.length === 0 && (
          <div className="flex flex-col items-center text-center py-10">
            <p className="text-sm text-[var(--mute)] mb-5">
              Belum ada pesanan yang dibuat dari browser ini.
            </p>
            <Link href="/shop">
              <Button variant="primary">Lihat Katalog</Button>
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-4 min-w-0">
          {localOrders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      </section>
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
