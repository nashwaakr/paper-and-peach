'use client';
import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eraser,
  Eye,
  EyeOff,
  MousePointer2,
  Plus,
  RefreshCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { FrameSlot } from '@/types/photoboothFrame';

export type SlotEditorMode = 'edit' | 'wand';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  kind: 'move' | 'resize' | 'draw';
  slotIdx: number;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startNormX: number;
  startNormY: number;
  originSlot?: FrameSlot;
  rect: DOMRect;
}

interface SlotPreviewEditorProps {
  previewUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  slots: FrameSlot[];
  selectedSlotIdx: number;
  isOpaqueImage: boolean;
  hasCanvaPlaceholders: boolean;
  showSlotGuides: boolean;
  editorMode: SlotEditorMode;
  canUndoImage: boolean;
  busyPunch: boolean;
  onSelectSlot: (idx: number) => void;
  onChangeSlots: (nextSlots: FrameSlot[]) => void;
  onAddDrawnSlot: (slot: FrameSlot) => void;
  onAddQuickSlot: () => void;
  onDeleteSlot: (idx: number) => void;
  onMagicWandClick: (normX: number, normY: number) => void;
  onAutoPunchCanva: () => void;
  onUndoImage: () => void;
  onToggleGuides: () => void;
  onChangeMode: (mode: SlotEditorMode) => void;
  onUploadClick: () => void;
  onResetStandard: () => void;
}

const SLOT_DEMO_GRADIENTS = [
  'linear-gradient(155deg, #EAE3D6 0%, #CFC5B4 100%)',
  'linear-gradient(155deg, #E2E7DF 0%, #C2CEC0 100%)',
  'linear-gradient(155deg, #EDE0D9 0%, #D4BEB3 100%)',
  'linear-gradient(155deg, #E2E0EC 0%, #C5C0D6 100%)',
  'linear-gradient(155deg, #EDE8D2 0%, #D4CCA8 100%)',
  'linear-gradient(155deg, #DDE6EA 0%, #B8CBD4 100%)',
];

const HANDLE_CONFIG: Array<{
  id: ResizeHandle;
  posClass: string;
  cursorClass: string;
  label: string;
}> = [
  { id: 'nw', posClass: '-top-2.5 -left-2.5', cursorClass: 'cursor-nwse-resize', label: 'Ubah ukuran kiri atas' },
  { id: 'n', posClass: '-top-2.5 left-1/2 -translate-x-1/2', cursorClass: 'cursor-ns-resize', label: 'Ubah ukuran atas' },
  { id: 'ne', posClass: '-top-2.5 -right-2.5', cursorClass: 'cursor-nesw-resize', label: 'Ubah ukuran kanan atas' },
  { id: 'e', posClass: 'top-1/2 -right-2.5 -translate-y-1/2', cursorClass: 'cursor-ew-resize', label: 'Ubah ukuran kanan' },
  { id: 'se', posClass: '-bottom-2.5 -right-2.5', cursorClass: 'cursor-nwse-resize', label: 'Ubah ukuran kanan bawah' },
  { id: 's', posClass: '-bottom-2.5 left-1/2 -translate-x-1/2', cursorClass: 'cursor-ns-resize', label: 'Ubah ukuran bawah' },
  { id: 'sw', posClass: '-bottom-2.5 -left-2.5', cursorClass: 'cursor-nesw-resize', label: 'Ubah ukuran kiri bawah' },
  { id: 'w', posClass: 'top-1/2 -left-2.5 -translate-y-1/2', cursorClass: 'cursor-ew-resize', label: 'Ubah ukuran kiri' },
];

const MIN_SLOT_SIZE = 0.05;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round4(v: number): number {
  return Number(v.toFixed(4));
}

export function getSlotDisplayPoseNumber(
  slots: FrameSlot[],
  idx: number
): { num: number; isDup: boolean } {
  const slot = slots[idx];
  if (!slot) return { num: idx + 1, isDup: false };
  if (slot.duplicateOf !== undefined) {
    return { num: slot.duplicateOf + 1, isDup: true };
  }
  let primaryIdx = 0;
  for (let i = 0; i <= idx; i++) {
    if (slots[i]?.duplicateOf === undefined) primaryIdx += 1;
  }
  return { num: primaryIdx, isDup: false };
}

export function SlotPreviewEditor({
  previewUrl,
  canvasWidth,
  canvasHeight,
  slots,
  selectedSlotIdx,
  isOpaqueImage,
  hasCanvaPlaceholders,
  showSlotGuides,
  editorMode,
  canUndoImage,
  busyPunch,
  onSelectSlot,
  onChangeSlots,
  onAddDrawnSlot,
  onAddQuickSlot,
  onDeleteSlot,
  onMagicWandClick,
  onAutoPunchCanva,
  onUndoImage,
  onToggleGuides,
  onChangeMode,
  onUploadClick,
  onResetStandard,
}: SlotPreviewEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [draftBox, setDraftBox] = useState<FrameSlot | null>(null);

  const safeSelectedIdx = Math.min(selectedSlotIdx, Math.max(0, slots.length - 1));
  const uniquePoses = slots.filter((s) => s.duplicateOf === undefined).length;
  const showOpaqueOverlay = isOpaqueImage && editorMode !== 'wand';

  const getNormPoint = (clientX: number, clientY: number, rect: DOMRect) => ({
    x: clamp((clientX - rect.left) / rect.width, 0, 1),
    y: clamp((clientY - rect.top) / rect.height, 0, 1),
  });

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!previewUrl || busyPunch) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const pt = getNormPoint(e.clientX, e.clientY, rect);

    if (editorMode === 'wand') {
      e.preventDefault();
      onMagicWandClick(pt.x, pt.y);
      return;
    }

    if (showOpaqueOverlay) return;

    // Tarik di area kosong untuk menggambar kotak slot baru langsung di frame
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'draw',
      slotIdx: -1,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: pt.x,
      startNormY: pt.y,
      rect,
    };
    setDraftBox({ x: pt.x, y: pt.y, width: 0, height: 0 });
  };

  const handleSlotPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number
  ) => {
    if (editorMode === 'wand' || showOpaqueOverlay || busyPunch) return;
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const slot = slots[idx];
    if (!slot || rect.width <= 0 || rect.height <= 0) return;

    onSelectSlot(idx);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'move',
      slotIdx: idx,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: 0,
      startNormY: 0,
      originSlot: { ...slot },
      rect,
    };
  };

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    idx: number,
    handle: ResizeHandle
  ) => {
    if (editorMode === 'wand' || showOpaqueOverlay || busyPunch) return;
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const slot = slots[idx];
    if (!slot || rect.width <= 0 || rect.height <= 0) return;

    onSelectSlot(idx);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'resize',
      slotIdx: idx,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: 0,
      startNormY: 0,
      originSlot: { ...slot },
      rect,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;

    const { rect } = drag;

    if (drag.kind === 'draw') {
      const pt = getNormPoint(e.clientX, e.clientY, rect);
      const x = Math.min(drag.startNormX, pt.x);
      const y = Math.min(drag.startNormY, pt.y);
      const width = Math.abs(pt.x - drag.startNormX);
      const height = Math.abs(pt.y - drag.startNormY);
      setDraftBox({
        x: round4(x),
        y: round4(y),
        width: round4(width),
        height: round4(height),
      });
      return;
    }

    const origin = drag.originSlot;
    if (!origin) return;

    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    if (drag.kind === 'move') {
      const nx = clamp(origin.x + dx, 0, 1 - origin.width);
      const ny = clamp(origin.y + dy, 0, 1 - origin.height);
      const next = slots.map((s, i) =>
        i === drag.slotIdx ? { ...s, x: round4(nx), y: round4(ny) } : s
      );
      onChangeSlots(next);
      return;
    }

    if (drag.kind === 'resize' && drag.handle) {
      let left = origin.x;
      let top = origin.y;
      let right = origin.x + origin.width;
      let bottom = origin.y + origin.height;

      if (drag.handle.includes('w')) {
        left = clamp(origin.x + dx, 0, right - MIN_SLOT_SIZE);
      }
      if (drag.handle.includes('e')) {
        right = clamp(origin.x + origin.width + dx, left + MIN_SLOT_SIZE, 1);
      }
      if (drag.handle.includes('n')) {
        top = clamp(origin.y + dy, 0, bottom - MIN_SLOT_SIZE);
      }
      if (drag.handle.includes('s')) {
        bottom = clamp(origin.y + origin.height + dy, top + MIN_SLOT_SIZE, 1);
      }

      const next = slots.map((s, i) =>
        i === drag.slotIdx
          ? {
              ...s,
              x: round4(left),
              y: round4(top),
              width: round4(right - left),
              height: round4(bottom - top),
            }
          : s
      );
      onChangeSlots(next);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;

    if (drag.kind === 'draw' && draftBox) {
      const finished = draftBox;
      setDraftBox(null);
      if (finished.width >= 0.05 && finished.height >= 0.04) {
        onAddDrawnSlot(finished);
      }
    }
  };

  const handleSlotKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, idx: number) => {
    if (editorMode !== 'edit') return;
    const slot = slots[idx];
    if (!slot) return;

    if ((e.key === 'Delete' || e.key === 'Backspace') && slots.length > 1) {
      e.preventDefault();
      onDeleteSlot(idx);
      return;
    }

    const step = e.shiftKey ? 0.02 : 0.005;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const nx = clamp(slot.x + dx, 0, 1 - slot.width);
    const ny = clamp(slot.y + dy, 0, 1 - slot.height);
    onChangeSlots(
      slots.map((s, i) => (i === idx ? { ...s, x: round4(nx), y: round4(ny) } : s))
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Header Pratinjau + Kontrol Mode Interaktif */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
          {isOpaqueImage
            ? 'Pratinjau Interaktif (Belum Berlubang)'
            : `Pratinjau Interaktif (${slots.length} slot · ${uniquePoses} pose unik)`}
        </p>

        {previewUrl && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!isOpaqueImage && (
              <button
                type="button"
                onClick={onToggleGuides}
                aria-pressed={showSlotGuides}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5"
              >
                {showSlotGuides ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{showSlotGuides ? 'Sembunyikan Garis' : 'Tampilkan Garis'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onResetStandard}
              className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#141414] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Slot
            </button>
          </div>
        )}
      </div>

      {/* Bilah Alat Langsung di Atas Kanvas: Atur Kotak vs Klik Lubangi */}
      {previewUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-1.5">
          <div className="flex items-center gap-1" role="group" aria-label="Mode editor kanvas">
            <button
              type="button"
              onClick={() => onChangeMode('edit')}
              aria-pressed={editorMode === 'edit'}
              className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                editorMode === 'edit'
                  ? 'bg-[#141414] text-white'
                  : 'text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" aria-hidden="true" />
              Atur Kotak
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('wand')}
              aria-pressed={editorMode === 'wand'}
              className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                editorMode === 'wand'
                  ? 'bg-[#141414] text-white'
                  : 'text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
              Klik Lubangi
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {editorMode === 'edit' && !isOpaqueImage && (
              <button
                type="button"
                onClick={onAddQuickSlot}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Kotak
              </button>
            )}
            {canUndoImage && (
              <button
                type="button"
                onClick={onUndoImage}
                disabled={busyPunch}
                className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1 disabled:opacity-45"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                Urungkan
              </button>
            )}
          </div>
        </div>
      )}

      {/* Banner 1-Klik jika masih ada Placeholder Canva yang belum dilubangi */}
      {previewUrl && hasCanvaPlaceholders && (
        <div className="rounded-[14px] border border-[#141414] bg-[#FFE066] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[#141414] leading-relaxed">
            <p className="font-heading font-bold text-sm">
              Masih ada placeholder bawaan Canva di frame ini
            </p>
            <p className="mt-0.5">
              Klik tombol di samping untuk melubangi area langit biru dan bukit hijau menjadi transparan otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={onAutoPunchCanva}
            disabled={busyPunch}
            className="min-h-[44px] px-4 rounded-full bg-[#141414] text-white text-xs font-semibold shrink-0 hover:opacity-90 disabled:opacity-50"
          >
            {busyPunch ? 'Melubangi...' : 'Lubangi Otomatis'}
          </button>
        </div>
      )}

      {/* Petunjuk Singkat Sesuai Mode Aktif */}
      {previewUrl && !showOpaqueOverlay && (
        <p className="text-[11px] text-[var(--mute)] leading-relaxed">
          {editorMode === 'wand' ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink)]">
              <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Klik langsung di dalam lubang foto pada gambar untuk membuatnya transparan. Slot otomatis terdeteksi ulang.
            </span>
          ) : (
            'Klik dan seret kotak untuk memindah, tarik titik sudut untuk ubah ukuran, atau seret di ruang kosong untuk menggambar slot baru.'
          )}
        </p>
      )}

      {/* Area Kanvas Interaktif */}
      <div
        style={{
          backgroundImage: 'repeating-conic-gradient(#E8E4DA 0% 25%, #FBFAF6 0% 50%)',
          backgroundSize: '16px 16px',
        }}
        className="w-full min-h-[440px] rounded-[18px] border border-[var(--line)] p-4 sm:p-5 flex items-center justify-center relative"
      >
        {previewUrl ? (
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              maxHeight: '540px',
              width: canvasWidth >= canvasHeight ? '100%' : 'auto',
              height: canvasWidth >= canvasHeight ? 'auto' : '520px',
            }}
            className={`relative max-w-full bg-white border border-black/15 select-none touch-none ${
              showOpaqueOverlay ? 'cursor-default' : 'cursor-crosshair'
            }`}
          >
            {/* Layer 1: Foto Simulasi berada DI BELAKANG PNG transparan frame */}
            {!isOpaqueImage &&
              slots.map((slot, idx) => {
                const info = getSlotDisplayPoseNumber(slots, idx);
                return (
                  <div
                    key={`sim-${idx}`}
                    aria-hidden="true"
                    style={{
                      left: `${slot.x * 100}%`,
                      top: `${slot.y * 100}%`,
                      width: `${slot.width * 100}%`,
                      height: `${slot.height * 100}%`,
                      background:
                        SLOT_DEMO_GRADIENTS[(info.num - 1) % SLOT_DEMO_GRADIENTS.length],
                    }}
                    className="absolute flex items-center justify-center overflow-hidden pointer-events-none"
                  >
                    <svg
                      viewBox="0 0 100 100"
                      className="w-3/5 h-3/5 text-[#141414]/20"
                      fill="currentColor"
                    >
                      <circle cx="50" cy="36" r="18" />
                      <path d="M 18 92 C 18 68 32 58 50 58 C 68 58 82 68 82 92 Z" />
                    </svg>
                  </div>
                );
              })}

            {/* Layer 2: PNG Frame Transparan menumpuk di atas foto simulasi */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Pratinjau frame PNG transparan"
              draggable={false}
              className={`absolute inset-0 w-full h-full object-fill pointer-events-none z-10 ${
                showOpaqueOverlay ? 'opacity-45' : ''
              }`}
            />

            {/* Layer 3a: Peringatan jika PNG 0% Transparan dan bukan mode Magic Wand */}
            {showOpaqueOverlay && (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#141414]/65">
                <div className="w-full max-w-[270px] rounded-[16px] bg-[#FBFAF6] border border-[#141414] p-4 text-center flex flex-col items-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#F3DCDC] text-[#141414] flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="font-heading font-bold text-sm text-[#141414]">
                    Area Foto Belum Transparan
                  </p>
                  <p className="text-[11px] text-[#5C5953] leading-relaxed">
                    Kamu bisa langsung klik area lubang foto di sini memakai alat <strong>Klik Lubangi</strong>, atau unggah ulang file PNG transparan.
                  </p>
                  <div className="flex flex-col gap-2 w-full mt-1">
                    <button
                      type="button"
                      onClick={() => onChangeMode('wand')}
                      className="w-full min-h-[44px] px-4 rounded-full bg-[#141414] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                      Gunakan Klik Lubangi
                    </button>
                    <button
                      type="button"
                      onClick={onUploadClick}
                      className="w-full min-h-[44px] px-4 rounded-full border border-[#141414]/25 bg-[var(--paper)] text-[#141414] text-xs font-semibold"
                    >
                      Unggah Ulang PNG
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Layer 3b: Kotak Slot Interaktif (Seret Pindah + 8 Titik Ubah Ukuran) */}
            {!isOpaqueImage &&
              editorMode === 'edit' &&
              showSlotGuides &&
              slots.map((slot, idx) => {
                const info = getSlotDisplayPoseNumber(slots, idx);
                const isSel = idx === safeSelectedIdx;
                return (
                  <div
                    key={`slot-box-${idx}`}
                    style={{
                      left: `${slot.x * 100}%`,
                      top: `${slot.y * 100}%`,
                      width: `${slot.width * 100}%`,
                      height: `${slot.height * 100}%`,
                    }}
                    className={`absolute transition-colors ${
                      isSel
                        ? 'z-30 border-2 border-solid border-[#141414] bg-[#FFE066]/15 ring-2 ring-[#FFE066]/70'
                        : 'z-20 border-2 border-dashed border-[#141414]/75 hover:border-[#141414] hover:bg-[#FFE066]/10'
                    }`}
                  >
                    {/* Area seret utama untuk memindah slot */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={
                        info.isDup
                          ? `Slot ${idx + 1}, Duplikat Pose ${info.num}. Seret untuk memindah.`
                          : `Slot ${idx + 1}, Pose ${info.num}. Seret untuk memindah.`
                      }
                      onPointerDown={(e) => handleSlotPointerDown(e, idx)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      onKeyDown={(e) => handleSlotKeyDown(e, idx)}
                      className="w-full h-full flex flex-col items-center justify-center cursor-move focus:outline-none"
                    >
                      <span
                        className={`px-2 py-0.5 rounded-full font-heading font-bold text-[10px] sm:text-[11px] leading-tight whitespace-nowrap pointer-events-none ${
                          info.isDup
                            ? 'bg-[#FFE066] text-[#141414] border border-[#141414]'
                            : 'bg-[#141414] text-white'
                        }`}
                      >
                        {info.isDup ? `Duplikat Pose ${info.num}` : `Pose ${info.num}`}
                      </span>
                    </div>

                    {/* Tombol Hapus cepat di pojok kanan atas slot aktif */}
                    {isSel && slots.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Hapus Slot ${idx + 1}`}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSlot(idx);
                        }}
                        className="absolute -top-3 -right-3 z-40 w-6 h-6 rounded-full bg-[#141414] text-white border border-white flex items-center justify-center hover:bg-[#B91C1C]"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}

                    {/* 8 Titik Pegangan Ubah Ukuran untuk Slot Terpilih */}
                    {isSel &&
                      HANDLE_CONFIG.map((h) => {
                        if (h.id === 'ne' && slots.length > 1) return null;
                        return (
                          <button
                            key={h.id}
                            type="button"
                            aria-label={h.label}
                            onPointerDown={(e) => handleResizePointerDown(e, idx, h.id)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            className={`absolute ${h.posClass} ${h.cursorClass} z-40 w-5 h-5 flex items-center justify-center touch-none focus:outline-none`}
                          >
                            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#FBFAF6] border-2 border-[#141414] block" />
                          </button>
                        );
                      })}
                  </div>
                );
              })}

            {/* Layer 3c: Pratinjau Garis Putus saat Menggambar Kotak Slot Baru */}
            {draftBox && draftBox.width > 0.01 && draftBox.height > 0.01 && (
              <div
                aria-hidden="true"
                style={{
                  left: `${draftBox.x * 100}%`,
                  top: `${draftBox.y * 100}%`,
                  width: `${draftBox.width * 100}%`,
                  height: `${draftBox.height * 100}%`,
                }}
                className="absolute z-40 border-2 border-dashed border-[#141414] bg-[#FFE066]/30 pointer-events-none"
              />
            )}

            {/* Overlay indikator proses pelubangan */}
            {busyPunch && (
              <div className="absolute inset-0 z-40 bg-[#FBFAF6]/75 flex items-center justify-center">
                <span className="px-4 py-2 rounded-full bg-[#141414] text-white text-xs font-semibold">
                  Memproses area transparan...
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center max-w-xs">
            <p className="font-heading font-semibold text-base text-[var(--ink)] mb-1">
              Belum ada file PNG dipilih
            </p>
            <p className="text-xs text-[var(--mute)] leading-relaxed">
              Unggah file PNG frame dari Canva atau Figma. Lubang foto, placeholder Canva, dan tipe layout akan langsung dikenali di sini.
            </p>
          </div>
        )}
      </div>

      {/* Daftar Pill Slot Cepat + Hapus Slot Terpilih */}
      {slots.length > 0 && !isOpaqueImage && (
        <div className="flex flex-wrap items-center gap-1.5">
          {slots.map((_, idx) => {
            const info = getSlotDisplayPoseNumber(slots, idx);
            const active = idx === safeSelectedIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onSelectSlot(idx);
                  if (editorMode === 'wand') onChangeMode('edit');
                }}
                className={`min-h-[44px] px-3 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#141414] text-white border-[#141414]'
                    : 'bg-[var(--paper)] text-[var(--ink)] border-[var(--line)] hover:border-[#141414]'
                }`}
              >
                {info.isDup
                  ? `Slot ${idx + 1} · Duplikat Pose ${info.num}`
                  : `Slot ${idx + 1} · Pose ${info.num}`}
              </button>
            );
          })}

          {slots.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteSlot(safeSelectedIdx)}
              aria-label={`Hapus Slot ${safeSelectedIdx + 1}`}
              className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[#B91C1C] text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Hapus Slot {safeSelectedIdx + 1}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
