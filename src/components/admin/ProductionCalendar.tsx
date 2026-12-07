'use client';
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ORDER_STATUS_LABEL, type Order } from '@/types/order';

interface ProductionCalendarProps {
  orders: Order[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
}

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function toIsoDate(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function ProductionCalendar({
  orders,
  selectedDate,
  onSelectDate,
}: ProductionCalendarProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const ordersByDate = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const key = (o.scheduledDate || o.createdAt).slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }
    return map;
  }, [orders]);

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const activeDayOrders = selectedDate ? ordersByDate.get(selectedDate) ?? [] : [];

  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="font-heading font-semibold text-base tracking-[-0.03em] text-[var(--ink)]">
            Jadwal Produksi &amp; Kirim
          </h2>
          <p className="text-xs text-[var(--mute)]">
            {MONTHS[viewMonth]} {viewYear}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Bulan sebelumnya"
            className="w-11 h-11 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Bulan berikutnya"
            className="w-11 h-11 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Day Headers */}
      <div className="grid grid-cols-7 gap-1 mb-2 text-center">
        {DAYS.map((d) => (
          <span key={d} className="text-[11px] font-medium text-[var(--mute)] py-1">
            {d}
          </span>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} />;
          const iso = toIsoDate(viewYear, viewMonth, day);
          const count = ordersByDate.get(iso)?.length ?? 0;
          const isSelected = selectedDate === iso;
          const isToday = todayIso === iso;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : iso)}
              aria-label={`${day} ${MONTHS[viewMonth]} ${viewYear}${count > 0 ? `, ${count} pesanan` : ''}`}
              aria-pressed={isSelected}
              className={`h-10 w-full rounded-full text-xs font-medium flex flex-col items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-[var(--ink)] text-white font-semibold'
                  : count > 0
                    ? 'bg-[var(--highlight)] text-[var(--ink)] font-semibold border border-[var(--ink)]/25'
                    : isToday
                      ? 'border border-[var(--ink)] text-[var(--ink)] font-semibold'
                      : 'text-[var(--ink)] hover:bg-[var(--paper)]'
              }`}
            >
              <span>{day}</span>
            </button>
          );
        })}
      </div>

      {/* Legend & Selected Date Filter */}
      <div className="mt-4 pt-4 border-t border-[var(--line)]">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--mute)] mb-3">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[var(--highlight)] border border-[var(--ink)]/30" />
            <span>Ada jadwal pesanan</span>
          </span>
          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="font-medium text-[var(--ink)] underline underline-offset-2"
            >
              Reset tanggal
            </button>
          )}
        </div>

        {selectedDate && (
          <div className="rounded-[14px] bg-[var(--paper)] border border-[var(--line)] p-3">
            <p className="text-xs font-semibold text-[var(--ink)] mb-2">
              Jadwal {selectedDate} ({activeDayOrders.length} pesanan)
            </p>
            {activeDayOrders.length === 0 ? (
              <p className="text-xs text-[var(--mute)]">
                Tidak ada tenggat pengiriman pada tanggal ini.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {activeDayOrders.slice(0, 4).map((o) => (
                  <li key={o.id} className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono font-semibold text-[var(--ink)]">#{o.id}</span>
                    <span className="text-[var(--mute)] truncate flex-1">{o.customer.name}</span>
                    <span className="text-[11px] font-medium text-[var(--ink)]">
                      {ORDER_STATUS_LABEL[o.status]}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
