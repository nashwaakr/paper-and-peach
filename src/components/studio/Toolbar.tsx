'use client';
import React from 'react';
import { useStudioStore, ToolType } from '@/store/useStudioStore';
import { MousePointer2, Image as ImageIcon, Type, Pencil, Shapes, Camera } from 'lucide-react';

export function Toolbar() {
  const { selectedTool, setTool } = useStudioStore();

  const tools: { id: ToolType; icon: React.ReactNode; label: string }[] = [
    { id: 'select', icon: <MousePointer2 size={20} aria-hidden="true" />, label: 'Pilih' },
    { id: 'upload', icon: <ImageIcon size={20} aria-hidden="true" />, label: 'Unggah' },
    { id: 'text', icon: <Type size={20} aria-hidden="true" />, label: 'Teks' },
    { id: 'draw', icon: <Pencil size={20} aria-hidden="true" />, label: 'Gambar' },
    { id: 'elements', icon: <Shapes size={20} aria-hidden="true" />, label: 'Elemen' },
    { id: 'photobooth', icon: <Camera size={20} aria-hidden="true" />, label: 'Booth' },
  ];

  return (
    <div className="flex flex-row lg:flex-col gap-2 w-full lg:w-24 shrink-0 overflow-x-auto bg-[var(--surface)] border-b lg:border-b-0 lg:border-r border-[var(--line)] p-2.5 lg:p-4 items-center justify-start lg:justify-start">
      {tools.map((t) => {
        const active = selectedTool === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={active}
            onClick={() => setTool(t.id)}
            className={`flex flex-col items-center justify-center min-w-[60px] lg:w-16 h-14 lg:h-16 rounded-[14px] transition-colors shrink-0 ${
              active
                ? 'bg-[var(--ink)] text-white'
                : 'text-[var(--mute)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
            }`}
          >
            {t.icon}
            <span className="text-[11px] font-semibold mt-1">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
