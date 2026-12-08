'use client';
import React, { useEffect, useRef, useState } from 'react';
import type { Canvas } from 'fabric';
import { useStudioStore } from '@/store/useStudioStore';
import {
  HEART_PATH,
  addBackground,
  addImageFromUrl,
  createClipPath,
  deleteSelected,
  setDrawingMode,
  readActiveText,
} from '@/lib/studioActions';

export function StudioCanvas() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const elRef = useRef<HTMLCanvasElement>(null);
  const canvas = useStudioStore((s) => s.canvas);
  const { shape, size, bleed } = useStudioStore((s) => s.canvasConfig);
  const selectedTool = useStudioStore((s) => s.selectedTool);
  const brushColor = useStudioStore((s) => s.brushColor);
  const brushSize = useStudioStore((s) => s.brushSize);
  const total = size + bleed * 2;
  const [displaySize, setDisplaySize] = useState<number>(total);

  // Hitung lebar wadah agar kanvas pas di layar HP (<= 340px) maupun desktop
  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    const measure = () => {
      const w = Math.floor(node.getBoundingClientRect().width);
      if (w > 0) {
        setDisplaySize(Math.min(total, w));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [total]);

  // Terapkan skala CSS ke Fabric.js tanpa mengubah resolusi cetak internal (540x540)
  useEffect(() => {
    if (!canvas || displaySize <= 0) return;
    canvas.setDimensions(
      { width: `${displaySize}px`, height: `${displaySize}px` },
      { cssOnly: true }
    );
    canvas.calcOffset();
  }, [canvas, displaySize]);

  // 1. Buat canvas Fabric
  useEffect(() => {
    let disposed = false;
    let instance: Canvas | null = null;

    (async () => {
      const { Canvas } = await import('fabric');
      if (disposed || !elRef.current) return;

      const c = new Canvas(elRef.current, {
        width: total,
        height: total,
        preserveObjectStacking: true,
      });
      instance = c;

      c.clipPath = await createClipPath(shape, total);
      await addBackground(c, useStudioStore.getState().bgColor, total);
      if (disposed) {
        c.dispose();
        return;
      }

      const initialW = wrapperRef.current
        ? Math.min(total, Math.floor(wrapperRef.current.getBoundingClientRect().width) || total)
        : total;
      c.setDimensions(
        { width: `${initialW}px`, height: `${initialW}px` },
        { cssOnly: true }
      );
      c.calcOffset();

      const { setHasSelection, setCanvas, setActiveText } = useStudioStore.getState();
      const sync = () => setActiveText(readActiveText(c));
      c.on('selection:created', () => {
        setHasSelection(true);
        sync();
      });
      c.on('selection:updated', () => {
        setHasSelection(true);
        sync();
      });
      c.on('selection:cleared', () => {
        setHasSelection(false);
        setActiveText(null);
      });
      c.on('text:changed', sync);

      c.requestRenderAll();
      setCanvas(c);

      for (const src of useStudioStore.getState().takePendingImages()) {
        if (disposed) return;
        try {
          await addImageFromUrl(c, src);
        } catch {
          // Lewati gambar yang gagal dimuat
        }
      }
    })();

    return () => {
      disposed = true;
      const { setCanvas, setHasSelection, setActiveText } = useStudioStore.getState();
      setActiveText(null);
      setCanvas(null);
      setHasSelection(false);
      instance?.dispose();
    };
  }, [shape, size, bleed, total]);

  // 2. Sinkronkan mode coret-coret dengan tool & warna kuas
  useEffect(() => {
    if (!canvas) return;
    setDrawingMode(canvas, selectedTool === 'draw', brushColor, brushSize);
  }, [canvas, selectedTool, brushColor, brushSize]);

  // 3. Tombol Delete / Backspace menghapus objek terpilih
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const c = useStudioStore.getState().canvas;
      if (!c) return;
      const active = c.getActiveObject() as unknown as { isEditing?: boolean } | undefined;
      if (active?.isEditing) return;
      e.preventDefault();
      deleteSelected(c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inner = total - bleed * 2;
  const cutStyle = {
    fill: 'none',
    stroke: '#141414',
    strokeWidth: 2,
    strokeDasharray: '8 6',
  } as const;

  return (
    <div
      ref={wrapperRef}
      className="w-full aspect-square max-w-[340px] md:max-w-[480px] mx-auto relative rounded-[20px] border border-[var(--line)] overflow-hidden"
      style={{
        backgroundImage:
          'conic-gradient(#EAE5DA 25%, #FFFFFF 0 50%, #EAE5DA 0 75%, #FFFFFF 0)',
        backgroundSize: '20px 20px',
      }}
    >
      <div style={{ width: displaySize, height: displaySize }} className="relative mx-auto">
        <canvas ref={elRef} />
        {/* Garis potong putus-putus */}
        <svg
          viewBox={`0 0 ${total} ${total}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {shape === 'round' && (
            <circle cx={total / 2} cy={total / 2} r={inner / 2} style={cutStyle} />
          )}
          {shape === 'square' && (
            <rect
              x={bleed}
              y={bleed}
              width={inner}
              height={inner}
              rx={inner * 0.08}
              style={cutStyle}
            />
          )}
          {shape === 'heart' && (
            <path
              d={HEART_PATH}
              transform={`translate(${bleed} ${bleed + (inner - 0.9 * inner) / 2}) scale(${inner / 100})`}
              style={{ ...cutStyle, strokeWidth: 2 / (inner / 100) }}
            />
          )}
        </svg>
      </div>
    </div>
  );
}
