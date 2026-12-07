'use client';
import React, { useMemo } from 'react';
import { formatPrice } from '@/lib/pricing';
import type { Order } from '@/types/order';

export type PeriodKey = 'month' | '3m' | '6m' | 'all';

interface RevenueBarChartProps {
  orders: Order[];
  period: PeriodKey;
  onChangePeriod: (p: PeriodKey) => void;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function RevenueBarChart({ orders, period, onChangePeriod }: RevenueBarChartProps) {
  const buckets = useMemo(() => {
    const now = new Date();
    const count = period === 'month' ? 4 : period === '3m' ? 3 : 6;
    const validOrders = orders.filter((o) => o.status !== 'cancelled');

    if (period === 'month') {
      // 4 minggu pada bulan berjalan
      const weeks = [1, 2, 3, 4].map((w) => ({
        key: `M${w}`,
        label: `Minggu ${w}`,
        original: 0,
        custom: 0,
      }));
      for (const order of validOrders) {
        const d = new Date(order.createdAt);
        if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) continue;
        const wIdx = Math.min(3, Math.floor((d.getDate() - 1) / 7));
        for (const it of order.items) {
          const val = it.pricePerUnit * it.quantity;
          if (it.itemType === 'original_brand') weeks[wIdx].original += val;
          else weeks[wIdx].custom += val;
        }
      }
      return weeks;
    }

    const months: { key: string; label: string; original: number; custom: number; y: number; m: number }[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${dt.getFullYear()}-${dt.getMonth()}`,
        label: MONTH_NAMES[dt.getMonth()],
        original: 0,
        custom: 0,
        y: dt.getFullYear(),
        m: dt.getMonth(),
      });
    }

    for (const order of validOrders) {
      const d = new Date(order.createdAt);
      const bucket = months.find((b) => b.y === d.getFullYear() && b.m === d.getMonth());
      if (!bucket) continue;
      for (const it of order.items) {
        const val = it.pricePerUnit * it.quantity;
        if (it.itemType === 'original_brand') bucket.original += val;
        else bucket.custom += val;
      }
    }

    return months;
  }, [orders, period]);

  const maxTotal = useMemo(
    () => Math.max(...buckets.map((b) => Math.max(b.original, b.custom)), 0),
    [buckets]
  );

  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)]">
            Pendapatan Orisinal vs Custom Print
          </h2>
          <div className="flex items-center gap-4 mt-1.5 text-xs text-[var(--mute)]">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[var(--ink)]" />
              <span>Orisinal Brand</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[var(--highlight)] border border-[var(--ink)]/35"
              />
              <span>Custom User</span>
            </span>
          </div>
        </div>

        <label className="sr-only" htmlFor="chart-period-select">
          Filter periode grafik
        </label>
        <select
          id="chart-period-select"
          value={period}
          onChange={(e) => onChangePeriod(e.target.value as PeriodKey)}
          className="h-11 px-4 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
        >
          <option value="month">Bulan ini</option>
          <option value="3m">3 Bulan terakhir</option>
          <option value="6m">6 Bulan terakhir</option>
          <option value="all">6 Bulan (Semua)</option>
        </select>
      </div>

      {maxTotal === 0 ? (
        <div className="h-48 rounded-[14px] bg-[var(--paper)] border border-[var(--line)] flex flex-col items-center justify-center text-center px-4">
          <p className="font-heading font-semibold text-sm text-[var(--ink)]">
            Belum ada transaksi pada periode ini
          </p>
          <p className="text-xs text-[var(--mute)] mt-1 max-w-sm">
            Grafik batang kapsul akan terisi otomatis begitu pembeli menyelesaikan pesanan di halaman checkout.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 items-end h-52 pt-4" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
          {buckets.map((b) => {
            const origPct = maxTotal > 0 ? Math.max(b.original > 0 ? 12 : 4, Math.round((b.original / maxTotal) * 100)) : 4;
            const custPct = maxTotal > 0 ? Math.max(b.custom > 0 ? 12 : 4, Math.round((b.custom / maxTotal) * 100)) : 4;
            return (
              <div key={b.key} className="flex flex-col items-center gap-2 h-full justify-end">
                <div className="flex items-end justify-center gap-1.5 sm:gap-2 w-full h-36">
                  <div
                    title={`Orisinal Brand (${b.label}): ${formatPrice(b.original)}`}
                    style={{ height: `${origPct}%` }}
                    className="w-5 sm:w-7 rounded-full bg-[var(--ink)] transition-all duration-300"
                  />
                  <div
                    title={`Custom User (${b.label}): ${formatPrice(b.custom)}`}
                    style={{ height: `${custPct}%` }}
                    className="w-5 sm:w-7 rounded-full bg-[var(--highlight)] border border-[var(--ink)]/30 transition-all duration-300"
                  />
                </div>
                <span className="text-xs font-medium text-[var(--mute)]">{b.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
