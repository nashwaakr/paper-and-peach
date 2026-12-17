'use client';
import React, { useEffect, useRef, useState } from 'react';
import type { Canvas, FabricObject } from 'fabric';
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
        uniformScaling: true,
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

  // 3. Cubit 2 jari (pinch-to-zoom & geser) untuk zoom in/out halus di HP
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || !canvas) return;

    type PinchState = {
      target: FabricObject;
      prevLockX: boolean;
      prevLockY: boolean;
      startDist: number;
      startPinchX: number;
      startPinchY: number;
      startCenterX: number;
      startCenterY: number;
      startScaleX: number;
      startScaleY: number;
      minFactor: number;
      maxFactor: number;
    };

    let pinchActive = false;
    let pinch: PinchState | null = null;

    const getCanvasMidpoint = (t1: Touch, t2: Touch) => {
      const rect = canvas.upperCanvasEl.getBoundingClientRect();
      const ratioX = canvas.getWidth() / (rect.width || 1);
      const ratioY = canvas.getHeight() / (rect.height || 1);
      const mx = (t1.clientX + t2.clientX) / 2;
      const my = (t1.clientY + t2.clientY) / 2;
      return {
        x: (mx - rect.left) * ratioX,
        y: (my - rect.top) * ratioY,
      };
    };

    const getTouchDistance = (t1: Touch, t2: Touch) =>
      Math.max(8, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));

    const resolveTarget = (): FabricObject | null => {
      const active = canvas.getActiveObject();
      if (active) return active;
      const userObjs = canvas.getObjects().slice(1);
      if (!userObjs.length) return null;
      const topImage = [...userObjs]
        .reverse()
        .find((o) => o.type?.toLowerCase() === 'image');
      return topImage ?? userObjs[userObjs.length - 1];
    };

    const releaseLocks = () => {
      if (!pinch) return;
      pinch.target.lockMovementX = pinch.prevLockX;
      pinch.target.lockMovementY = pinch.prevLockY;
      pinch.target.setCoords();
      canvas.requestRenderAll();
      pinch = null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (canvas.isDrawingMode) return;
      if (e.touches.length !== 2) return;

      const target = resolveTarget();
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();
      canvas.endCurrentTransform(e);

      if (canvas.getActiveObject() !== target) {
        canvas.setActiveObject(target);
      }

      if (pinch) {
        releaseLocks();
      }

      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const mid = getCanvasMidpoint(t1, t2);
      const center = target.getCenterPoint();
      const startScaleX = target.scaleX ?? 1;
      const startScaleY = target.scaleY ?? 1;
      const maxDim = Math.max(target.width || 1, target.height || 1);
      const minDim = Math.min(target.width || 1, target.height || 1);
      const minScale = Math.min(0.05, (canvas.getWidth() * 0.15) / maxDim);
      const maxScale = Math.max(6, (canvas.getWidth() * 5) / minDim);
      const baseScale = Math.max(startScaleX, startScaleY, 0.001);

      pinch = {
        target,
        prevLockX: Boolean(target.lockMovementX),
        prevLockY: Boolean(target.lockMovementY),
        startDist: getTouchDistance(t1, t2),
        startPinchX: mid.x,
        startPinchY: mid.y,
        startCenterX: center.x,
        startCenterY: center.y,
        startScaleX,
        startScaleY,
        minFactor: minScale / baseScale,
        maxFactor: maxScale / baseScale,
      };
      target.lockMovementX = true;
      target.lockMovementY = true;
      pinchActive = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchActive) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.touches.length !== 2 || !pinch) return;

      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = getTouchDistance(t1, t2);
      const rawFactor = dist / pinch.startDist;
      const factor = Math.min(pinch.maxFactor, Math.max(pinch.minFactor, rawFactor));
      const mid = getCanvasMidpoint(t1, t2);

      const nextCenterX = mid.x + (pinch.startCenterX - pinch.startPinchX) * factor;
      const nextCenterY = mid.y + (pinch.startCenterY - pinch.startPinchY) * factor;

      const pt = pinch.target.getCenterPoint();
      pt.x = nextCenterX;
      pt.y = nextCenterY;
      pinch.target.set({
        scaleX: pinch.startScaleX * factor,
        scaleY: pinch.startScaleY * factor,
      });
      pinch.target.setPositionByOrigin(pt, 'center', 'center');
      pinch.target.setCoords();
      canvas.requestRenderAll();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!pinchActive) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.touches.length === 0) {
        releaseLocks();
        canvas.endCurrentTransform(e);
        pinchActive = false;
      } else {
        // Jaga agar saat 1 jari dilepas lebih dulu, objek tidak meloncat sebelum semua jari terangkat
        releaseLocks();
      }
    };

    const onPointerBlock = (e: PointerEvent) => {
      if (!pinchActive) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const onGesture = (e: Event) => {
      e.preventDefault();
    };

    wrapper.addEventListener('touchstart', onTouchStart, { capture: true, passive: false });
    wrapper.addEventListener('touchmove', onTouchMove, { capture: true, passive: false });
    wrapper.addEventListener('touchend', onTouchEnd, { capture: true, passive: false });
    wrapper.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: false });
    wrapper.addEventListener('pointerdown', onPointerBlock, { capture: true, passive: false });
    wrapper.addEventListener('pointermove', onPointerBlock, { capture: true, passive: false });
    wrapper.addEventListener('gesturestart', onGesture, { passive: false });
    wrapper.addEventListener('gesturechange', onGesture, { passive: false });
    wrapper.addEventListener('gestureend', onGesture, { passive: false });

    return () => {
      releaseLocks();
      wrapper.removeEventListener('touchstart', onTouchStart, { capture: true });
      wrapper.removeEventListener('touchmove', onTouchMove, { capture: true });
      wrapper.removeEventListener('touchend', onTouchEnd, { capture: true });
      wrapper.removeEventListener('touchcancel', onTouchEnd, { capture: true });
      wrapper.removeEventListener('pointerdown', onPointerBlock, { capture: true });
      wrapper.removeEventListener('pointermove', onPointerBlock, { capture: true });
      wrapper.removeEventListener('gesturestart', onGesture);
      wrapper.removeEventListener('gesturechange', onGesture);
      wrapper.removeEventListener('gestureend', onGesture);
    };
  }, [canvas]);

  // 4. Tombol Delete / Backspace menghapus objek terpilih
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
      className="w-full aspect-square max-w-[340px] md:max-w-[480px] mx-auto relative rounded-[20px] border border-[var(--line)] overflow-hidden touch-none select-none"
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
