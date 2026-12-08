'use client';
import React from 'react';

const PALETTE = [
  '#3B2A20',
  '#FFFFFF',
  '#F4F1EA',
  '#FFE066',
  '#FFB38A',
  '#EA431B',
  '#C9B5E8',
  '#1B4FE0',
  '#1B4B36',
  '#141414',
];

interface Props {
  value: string;
  onChange: (color: string) => void;
  compact?: boolean;
}

export function ColorPicker({ value, onChange, compact = false }: Props) {
  const btnSize = compact ? 'w-11 h-11 sm:w-9 sm:h-9' : 'w-11 h-11';
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {PALETTE.map((c) => {
        const active = value.toLowerCase() === c.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            aria-label={`Pilih warna ${c}`}
            aria-pressed={active}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`${btnSize} rounded-full border transition-transform shrink-0 ${
              active
                ? 'border-[#141414] scale-105 ring-2 ring-[#141414] ring-offset-2'
                : 'border-[#141414]/25 hover:scale-105'
            }`}
          />
        );
      })}
      <label
        title="Pilih warna kustom"
        aria-label="Pilih warna kustom"
        className={`relative ${btnSize} rounded-full border border-dashed border-[#141414]/60 overflow-hidden cursor-pointer shrink-0`}
        style={{ background: 'conic-gradient(#EA431B, #FFE066, #1B4B36, #1B4FE0, #C9B5E8, #EA431B)' }}
      >
        <input
          type="color"
          aria-label="Input warna kustom"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </label>
    </div>
  );
}
