'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Upload, X, Maximize, Minimize, Camera, Check, Plus, LayoutGrid, Copy } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { ColorPicker } from './ColorPicker';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, fileToDataUrl } from '@/lib/image';
import type { OriginalDesign } from '@/types/originalDesign';
import {
  A5_SHEET,
  addImageFromUrl,
  autoArrangeA5Stickers,
  duplicateSelected,
  fitSelectedImage,
  addShape,
  addText,
  applyColorToSelection,
  applyTextStyle,
  readActiveText,
  selectA5SlotObject,
  setActiveTextContent,
  setBackground,
  type ElementKind,
} from '@/lib/studioActions';

const FONTS = ['Georgia', 'Trebuchet MS', 'Verdana', 'Courier New', 'Comic Sans MS', 'Impact'];

const ELEMENTS: { kind: ElementKind; label: string }[] = [
  { kind: 'circle', label: 'Lingkaran' },
  { kind: 'square', label: 'Kotak' },
  { kind: 'triangle', label: 'Segitiga' },
  { kind: 'heart', label: 'Hati' },
  { kind: 'star', label: 'Bintang' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--mute)] mb-2.5">
        {title}
      </h3>
      {children}
    </div>
  );
}

const primaryBtn =
  'w-full min-h-[44px] py-2.5 px-4 rounded-full bg-[var(--ink)] text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-45 disabled:cursor-not-allowed';

export function ToolPanel() {
  const {
    canvas,
    canvasConfig,
    selectedTool,
    setTool,
    hasSelection,
    activeText,
    setActiveText,
    color,
    setColor,
    brushColor,
    setBrushColor,
    brushSize,
    setBrushSize,
    bgColor,
    setBgColor,
    uploads,
    addUpload,
    removeUpload,
    imageCount,
    filledSlots,
  } = useStudioStore();

  const isA5 = canvasConfig.mode === 'a5-sheet';
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingSlotRef = useRef<number | undefined>(undefined);
  const [text, setText] = useState('');
  const [font, setFont] = useState(FONTS[0]);
  const [fontSize, setFontSize] = useState(56);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [brandAssets, setBrandAssets] = useState<OriginalDesign[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/original-designs?published=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { designs?: OriginalDesign[] } | null) => {
        if (active && Array.isArray(data?.designs)) {
          setBrandAssets(data.designs);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const shownText = activeText ? activeText.text : text;
  const shownFont = activeText ? activeText.fontFamily : font;
  const shownSize = activeText ? activeText.fontSize : fontSize;
  const shownColor = activeText ? activeText.fill : color;

  const refreshActiveText = () => {
    if (canvas) setActiveText(readActiveText(canvas));
  };

  const pickColor = (c: string) => {
    setColor(c);
    if (canvas) {
      applyColorToSelection(canvas, c);
      refreshActiveText();
    }
  };

  const handleFiles = async (files: FileList | File[]) => {
    if (!canvas) {
      pendingSlotRef.current = undefined;
      return;
    }
    const list = Array.from(files);
    if (!list.length) {
      pendingSlotRef.current = undefined;
      return;
    }
    const targetSlot = pendingSlotRef.current;
    pendingSlotRef.current = undefined;
    setError('');
    setUploading(true);
    const problems: string[] = [];
    let added = 0;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      if (!ACCEPTED_TYPES.includes(file.type)) {
        problems.push(`${file.name}: format harus PNG, JPG, WebP, GIF, atau SVG.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        problems.push(`${file.name}: ukuran maksimal 10 MB.`);
        continue;
      }
      try {
        const src = await fileToDataUrl(file);
        await addImageFromUrl(
          canvas,
          src,
          i === 0 && typeof targetSlot === 'number' ? { slotIndex: targetSlot } : undefined
        );
        addUpload({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          src,
        });
        added++;
      } catch {
        problems.push(`${file.name}: gambar tidak bisa dibaca, coba file lain.`);
      }
    }
    setUploading(false);
    if (problems.length) setError(problems.join(' '));
    if (added && !isA5) setTool('select');
  };

  const triggerFilePick = (slotIndex?: number) => {
    pendingSlotRef.current = slotIndex;
    fileRef.current?.click();
  };

  const activeIsImage =
    hasSelection && canvas?.getActiveObject()?.type?.toLowerCase() === 'image';

  let body: React.ReactNode = null;

  if (selectedTool === 'select') {
    body = (
      <>
        <Section title={isA5 ? 'Warna Kertas A5' : 'Warna Latar'}>
          <ColorPicker
            value={bgColor}
            onChange={(c) => {
              setBgColor(c);
              if (canvas) setBackground(canvas, c);
            }}
          />
        </Section>
        <Section title="Warna Objek Terpilih">
          <ColorPicker value={color} onChange={pickColor} />
          <p className="text-xs text-[var(--mute)] mt-3 leading-relaxed">
            {hasSelection
              ? 'Ketuk warna untuk ganti warna teks, bentuk, atau coretan yang sedang dipilih.'
              : 'Ketuk objek di kanvas dulu untuk mengubah warnanya.'}
          </p>
        </Section>
      </>
    );
  }

  if (selectedTool === 'upload') {
    body = (
      <>
        <Section title="Unggah Gambar">
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={!canvas || uploading}
            onClick={() => triggerFilePick(undefined)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`w-full flex flex-col items-center gap-2 py-8 px-3 rounded-[16px] border border-dashed border-[var(--ink)] text-[var(--ink)] font-semibold transition disabled:opacity-50 ${
              dragging ? 'bg-[#FFE066]/45' : 'bg-[var(--paper)] hover:bg-[#FFE066]/25'
            }`}
          >
            <Upload size={24} aria-hidden="true" />
            <span className="text-sm">
              {uploading
                ? 'Memasang...'
                : isA5
                  ? 'Tambah gambar (bisa pilih 5 sekaligus)'
                  : 'Pilih gambar dari galeri'}
            </span>
            <span className="text-xs font-normal text-[var(--mute)]">
              PNG, JPG, WebP, GIF, SVG · maks 10 MB
            </span>
          </button>
          {error && <p className="text-xs text-[#B91C1C] mt-3">{error}</p>}
          <p className="text-xs text-[var(--mute)] mt-3 leading-relaxed">
            {isA5
              ? 'Setiap gambar otomatis masuk ke slot kosong kertas A5. Kamu bisa geser, zoom, atau putar bebas.'
              : 'Geser gambar untuk pindah posisi, cubit 2 jari di HP untuk zoom in/out, atau tarik sudutnya untuk ubah ukuran & putar.'}
          </p>
        </Section>

        {isA5 && (
          <Section title={`5 Slot Stiker A5 (${imageCount}/5)`}>
            <div className="grid grid-cols-5 gap-1.5 mb-2.5">
              {A5_SHEET.slots.map((slot, idx) => {
                const isFilled = Boolean(filledSlots[idx]);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!canvas || uploading}
                    title={isFilled ? `Pilih stiker di slot ${slot.id}` : `Isi slot ${slot.id}`}
                    onClick={() => {
                      if (!canvas) return;
                      if (isFilled && selectA5SlotObject(canvas, idx)) return;
                      triggerFilePick(idx);
                    }}
                    className={`min-h-[44px] rounded-[10px] border text-xs font-semibold inline-flex items-center justify-center gap-0.5 transition-colors ${
                      isFilled
                        ? 'bg-[#DCEEE5] border-[#1B4B36]/30 text-[#1B4B36]'
                        : 'bg-[var(--paper)] border-dashed border-[var(--ink)]/40 text-[var(--ink)] hover:border-[var(--ink)]'
                    }`}
                  >
                    {isFilled ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Plus size={12} aria-hidden="true" />
                    )}
                    <span>{slot.id}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canvas || imageCount === 0}
                onClick={() => canvas && autoArrangeA5Stickers(canvas)}
                className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <LayoutGrid size={14} aria-hidden="true" />
                <span>Rapikan</span>
              </button>
              <button
                type="button"
                disabled={!canvas || !hasSelection}
                onClick={() => canvas && void duplicateSelected(canvas)}
                className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
              >
                <Copy size={14} aria-hidden="true" />
                <span>Duplikat</span>
              </button>
            </div>
          </Section>
        )}

        {activeIsImage && (
          <Section title="Atur Foto Terpilih">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--ink)] flex items-center justify-center gap-1.5"
                onClick={() => canvas && fitSelectedImage(canvas, 'fit')}
              >
                <Minimize size={15} aria-hidden="true" /> {isA5 ? 'Pas Slot' : 'Pas (Fit)'}
              </button>
              <button
                type="button"
                className="min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] text-xs font-semibold text-[var(--ink)] flex items-center justify-center gap-1.5"
                onClick={() => canvas && fitSelectedImage(canvas, 'fill')}
              >
                <Maximize size={15} aria-hidden="true" /> {isA5 ? 'Penuh Slot' : 'Penuh (Fill)'}
              </button>
            </div>
          </Section>
        )}

        {uploads.length > 0 && (
          <Section title="Riwayat Unggahan">
            <div className="grid grid-cols-3 gap-2">
              {uploads.map((u) => (
                <div key={u.id} className="relative group">
                  <button
                    type="button"
                    title={`Pasang ${u.name} lagi`}
                    disabled={!canvas}
                    onClick={async () => {
                      if (!canvas) return;
                      await addImageFromUrl(canvas, u.src);
                      setTool('select');
                    }}
                    className="block w-full aspect-square rounded-[12px] overflow-hidden border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] transition"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u.src} alt={u.name} className="w-full h-full object-cover" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${u.name}`}
                    onClick={() => removeUpload(u.id)}
                    className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-white border border-[var(--line)] text-[var(--ink)] flex items-center justify-center"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </Section>
        )}
      </>
    );
  }

  if (selectedTool === 'text') {
    body = (
      <>
        <Section title={activeText ? 'Edit Teks Terpilih' : 'Tulis Teks'}>
          <input
            value={shownText}
            onChange={(e) => {
              const v = e.target.value;
              if (activeText && canvas) {
                setActiveTextContent(canvas, v);
                refreshActiveText();
              } else {
                setText(v);
              }
            }}
            placeholder="Tulis teks di sini..."
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
          />
        </Section>
        <Section title="Jenis Huruf">
          <select
            value={shownFont}
            onChange={(e) => {
              setFont(e.target.value);
              if (canvas) {
                applyTextStyle(canvas, { fontFamily: e.target.value });
                refreshActiveText();
              }
            }}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-sm text-[var(--ink)]"
          >
            {FONTS.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </select>
        </Section>
        <Section title={`Ukuran: ${shownSize}`}>
          <input
            type="range"
            min={16}
            max={140}
            value={shownSize}
            onChange={(e) => {
              const n = Number(e.target.value);
              setFontSize(n);
              if (canvas) {
                applyTextStyle(canvas, { fontSize: n });
                refreshActiveText();
              }
            }}
            className="w-full accent-[#141414]"
          />
        </Section>
        <Section title="Warna">
          <ColorPicker value={shownColor} onChange={pickColor} />
        </Section>
        <button
          type="button"
          disabled={!canvas}
          className={primaryBtn}
          onClick={async () => {
            if (!canvas) return;
            await addText(canvas, {
              text: activeText ? '' : text,
              color: shownColor,
              fontFamily: shownFont,
              fontSize: shownSize,
            });
            setText('');
          }}
        >
          {activeText ? 'Tambah Teks Lain' : 'Tambahkan Teks'}
        </button>
      </>
    );
  }

  if (selectedTool === 'draw') {
    body = (
      <>
        <Section title="Warna Kuas">
          <ColorPicker value={brushColor} onChange={setBrushColor} />
        </Section>
        <Section title={`Ukuran Kuas: ${brushSize} px`}>
          <input
            type="range"
            min={2}
            max={40}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-full accent-[#141414]"
          />
          <div className="mt-3 h-12 flex items-center justify-center rounded-[12px] bg-[var(--paper)] border border-[var(--line)]">
            <span
              className="rounded-full"
              style={{ width: brushSize, height: brushSize, backgroundColor: brushColor }}
            />
          </div>
        </Section>
        <p className="text-xs text-[var(--mute)] leading-relaxed">
          Coret langsung di atas kanvas. Pindah ke tab Pilih kalau mau geser hasil gambarnya.
        </p>
      </>
    );
  }

  if (selectedTool === 'elements') {
    body = (
      <>
        <Section title="Warna Bentuk">
          <ColorPicker value={color} onChange={pickColor} />
        </Section>
        <Section title="Bentuk Dasar">
          <div className="grid grid-cols-2 gap-2">
            {ELEMENTS.map((el) => (
              <button
                key={el.kind}
                type="button"
                disabled={!canvas}
                onClick={async () => {
                  if (!canvas) return;
                  await addShape(canvas, el.kind, color);
                  setTool('select');
                }}
                className="min-h-[44px] py-2.5 px-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)] transition disabled:opacity-50"
              >
                {el.label}
              </button>
            ))}
          </div>
        </Section>
        <Section title="Desain Orisinal Brand">
          {brandAssets.length === 0 ? (
            <p className="text-xs text-[var(--mute)]">
              Belum ada desain orisinal yang dipublikasikan admin.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {brandAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  disabled={!canvas}
                  onClick={async () => {
                    if (!canvas) return;
                    await addImageFromUrl(canvas, asset.imageUrl);
                    setTool('select');
                  }}
                  className="p-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)] transition text-left flex flex-col gap-1.5 disabled:opacity-50"
                >
                  <div className="w-full aspect-square rounded-[8px] overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.imageUrl}
                      alt={asset.title}
                      width={120}
                      height={120}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--ink)] truncate">
                    {asset.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Section>
      </>
    );
  }

  if (selectedTool === 'photobooth') {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-xs text-[var(--mute)] leading-relaxed">
          Ambil foto langsung lewat Photobooth Online, lalu kirim ke Studio ini untuk dijadikan pin atau stiker.
        </p>
        <Link
          href="/photobooth"
          className="min-h-[44px] px-4 rounded-full bg-[var(--ink)] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
        >
          <Camera size={15} aria-hidden="true" />
          <span>Buka Photobooth</span>
        </Link>
      </div>
    );
  }

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-[var(--surface)] border-t lg:border-t-0 lg:border-l border-[var(--line)] p-4 sm:p-5 overflow-y-auto">
      {body}
    </aside>
  );
}
