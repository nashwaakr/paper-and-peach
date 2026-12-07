'use client';
import React from 'react';

interface OrderProportionDonutProps {
  originalUnits: number;
  customUnits: number;
}

export function OrderProportionDonut({
  originalUnits,
  customUnits,
}: OrderProportionDonutProps) {
  const total = originalUnits + customUnits;
  const origPct = total > 0 ? Math.round((originalUnits / total) * 100) : 0;
  const customPct = total > 0 ? 100 - origPct : 0;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const origDash = total > 0 ? (originalUnits / total) * circumference : 0;
  const customDash = total > 0 ? (customUnits / total) * circumference : 0;

  return (
    <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5">
      <h2 className="font-heading font-semibold text-base tracking-[-0.03em] text-[var(--ink)] mb-4">
        Proporsi Pesanan
      </h2>

      <div className="flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="rgba(20,20,20,0.08)"
              strokeWidth="14"
            />
            {total > 0 && (
              <>
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="#FFE066"
                  strokeWidth="14"
                  strokeDasharray={`${customDash} ${circumference}`}
                  strokeDashoffset={-origDash}
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="#141414"
                  strokeWidth="14"
                  strokeDasharray={`${origDash} ${circumference}`}
                  strokeDashoffset={0}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-heading font-bold text-xl text-[var(--ink)] leading-none">
              {total}
            </span>
            <span className="text-[10px] font-medium text-[var(--mute)] mt-0.5">pcs</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-3 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--line)]">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
              <span aria-hidden="true" className="w-3 h-3 rounded-full bg-[var(--ink)]" />
              <span>Desain Orisinal</span>
            </span>
            <span className="font-heading font-bold text-sm text-[var(--ink)]">
              {originalUnits} ({origPct}%)
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink)]">
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full bg-[var(--highlight)] border border-[var(--ink)]/35"
              />
              <span>Custom User</span>
            </span>
            <span className="font-heading font-bold text-sm text-[var(--ink)]">
              {customUnits} ({customPct}%)
            </span>
          </div>
        </div>
      </div>

      {total === 0 && (
        <p className="text-xs text-[var(--mute)] mt-4 pt-3 border-t border-[var(--line)]">
          Belum ada item terjual. Data proporsi akan diperbarui otomatis saat pesanan masuk.
        </p>
      )}
    </section>
  );
}
