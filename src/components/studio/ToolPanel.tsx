'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Upload, X, Maximize, Minimize } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { ColorPicker } from './ColorPicker';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, fileToDataUrl } from '@/lib/image';
import type { OriginalDesign } from '@/types/originalDesign';
import {
  addImageFromUrl,
  fitSelectedImage,
  addShape,
  addText,
  applyColorToSelection,
  applyTextStyle,
  readActiveText,
  setActiveTextContent,
  setBackground,
  type ElementKind,
} from '@/lib/studioActions';

const FONTS = ['Georgia', 'Trebuchet MS', 'Verdana', 'Courier New', 'Comic Sans MS', 'Impact'];

const ELEMENTS: { kind: ElementKind; label: string }[] = [
  { kind: 'circle', label: 'Circle' },
  { kind: 'square', label: 'Square' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'heart', label: 'Heart' },
  { kind: 'star', label: 'Star' },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold text-[var(--color-cocoa)] mb-3">{title}</h3>
      {children}
    </div>
  );
}

const primaryBtn =
  'w-full py-3 rounded-[16px] border-[1.5px] border-[var(--color-peach-deep)] bg-[var(--color-peach-soft)] text-[var(--color-cocoa)] font-semibold hover:brightness-95 transition disabled:opacity-50 disabled:cursor-not-allowed';

export function ToolPanel() {
  const {
    canvas, selectedTool, setTool, hasSelection, activeText, setActiveText,
    color, setColor, brushColor, setBrushColor, brushSize, setBrushSize, bgColor, setBgColor,
    uploads, addUpload, removeUpload,
  } = useStudioStore();

  const fileRef = useRef<HTMLInputElement>(null);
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

  // Saat ada teks terpilih di canvas, panel menampilkan & mengedit teks itu.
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
      applyColorToSelection(canvas, c); // ikut mengubah objek yang sedang dipilih
      refreshActiveText();
    }
  };

  // Terima satu atau beberapa file (dari tombol atau drag & drop).
  const handleFiles = async (files: FileList | File[]) => {
    if (!canvas) return;
    const list = Array.from(files);
    if (!list.length) return;
    setError('');
    setUploading(true);
    const problems: string[] = [];
    let added = 0;
    for (const file of list) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        problems.push(`${file.name}: format tidak didukung (pakai PNG, JPG, WebP, GIF, atau SVG).`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        problems.push(`${file.name}: ukuran lebih dari 10 MB.`);
        continue;
      }
      try {
        const src = await fileToDataUrl(file);
        await addImageFromUrl(canvas, src);
        addUpload({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: file.name, src });
        added++;
      } catch {
        problems.push(`${file.name}: gambar tidak bisa dibaca, coba file lain.`);
      }
    }
    setUploading(false);
    if (problems.length) setError(problems.join(' '));
    if (added) setTool('select');
  };

  const activeIsImage =
    hasSelection && canvas?.getActiveObject()?.type?.toLowerCase() === 'image';

  let body: React.ReactNode = null;

  if (selectedTool === 'select') {
    body = (
      <>
        <Section title="Sticker background">
          <ColorPicker
            value={bgColor}
            onChange={(c) => {
              setBgColor(c);
              if (canvas) setBackground(canvas, c);
            }}
          />
        </Section>
        <Section title="Selected object color">
          <ColorPicker value={color} onChange={pickColor} />
          <p className="text-xs text-[var(--color-cocoa-70)] mt-3">
            {hasSelection
              ? 'Click a color to recolor the selected text, shape, or doodle.'
              : 'Select an object on the canvas first. Press Delete to remove it.'}
          </p>
        </Section>
      </>
    );
  }

  if (selectedTool === 'upload') {
    body = (
      <>
        <Section title="Upload your photo">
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
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`w-full flex flex-col items-center gap-2 py-10 rounded-[16px] border-[1.5px] border-dashed border-[var(--color-peach-deep)] text-[var(--color-cocoa)] font-semibold transition disabled:opacity-50 ${
              dragging ? 'bg-[var(--color-peach-soft)]' : 'bg-[var(--color-cream)] hover:bg-[var(--color-peach-soft)]'
            }`}
          >
            <Upload size={28} />
            {uploading ? 'Adding…' : 'Choose or drop image'}
            <span className="text-xs font-normal text-[var(--color-cocoa-70)]">
              PNG, JPG, WebP, GIF, SVG · max 10 MB
            </span>
          </button>
          {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
          <p className="text-xs text-[var(--color-cocoa-70)] mt-3">
            Drag the image to move it, and use the corner handles to resize or rotate.
          </p>
        </Section>

        {activeIsImage && (
          <Section title="Selected photo">
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className={`${primaryBtn} flex items-center justify-center gap-2`}
                onClick={() => canvas && fitSelectedImage(canvas, 'fit')}>
                <Minimize size={16} /> Fit
              </button>
              <button type="button" className={`${primaryBtn} flex items-center justify-center gap-2`}
                onClick={() => canvas && fitSelectedImage(canvas, 'fill')}>
                <Maximize size={16} /> Fill
              </button>
            </div>
            <p className="text-xs text-[var(--color-cocoa-70)] mt-3">
              Fit shows the whole photo. Fill covers the entire sticker.
            </p>
          </Section>
        )}

        {uploads.length > 0 && (
          <Section title="Your uploads">
            <div className="grid grid-cols-3 gap-2">
              {uploads.map((u) => (
                <div key={u.id} className="relative group">
                  <button
                    type="button"
                    title={`Add ${u.name} again`}
                    disabled={!canvas}
                    onClick={async () => {
                      if (!canvas) return;
                      await addImageFromUrl(canvas, u.src);
                      setTool('select');
                    }}
                    className="block w-full aspect-square rounded-[12px] overflow-hidden border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] hover:border-[var(--color-peach-deep)] transition"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u.src} alt={u.name} className="w-full h-full object-cover" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${u.name} from uploads`}
                    onClick={() => removeUpload(u.id)}
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white border border-[var(--color-border-warm)] text-[var(--color-cocoa)] hidden group-hover:flex items-center justify-center"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--color-cocoa-70)] mt-3">
              Click a photo to add it to the sticker again.
            </p>
          </Section>
        )}
      </>
    );
  }

  if (selectedTool === 'text') {
    body = (
      <>
        <Section title={activeText ? 'Editing selected text' : 'Your text'}>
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
            placeholder="Type something sweet"
            className="w-full px-4 py-3 rounded-[16px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa)] outline-none focus:border-[var(--color-peach-deep)]"
          />
        </Section>
        <Section title="Font">
          <select
            value={shownFont}
            onChange={(e) => {
              setFont(e.target.value);
              if (canvas) {
                applyTextStyle(canvas, { fontFamily: e.target.value });
                refreshActiveText();
              }
            }}
            className="w-full px-4 py-3 rounded-[16px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa)]"
          >
            {FONTS.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
            ))}
          </select>
        </Section>
        <Section title={`Size: ${shownSize}`}>
          <input
            type="range" min={16} max={140} value={shownSize}
            onChange={(e) => {
              const n = Number(e.target.value);
              setFontSize(n);
              if (canvas) {
                applyTextStyle(canvas, { fontSize: n });
                refreshActiveText();
              }
            }}
            className="w-full accent-[var(--color-peach-deep)]"
          />
        </Section>
        <Section title="Color">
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
          {activeText ? 'Add another text' : 'Add text'}
        </button>
        <p className="text-xs text-[var(--color-cocoa-70)] mt-3">
          Click any text on the canvas to edit it here. Drag to move it, or double-click to type directly on the canvas.
        </p>
      </>
    );
  }

  if (selectedTool === 'draw') {
    body = (
      <>
        <Section title="Brush color">
          <ColorPicker value={brushColor} onChange={setBrushColor} />
        </Section>
        <Section title={`Brush size: ${brushSize}`}>
          <input
            type="range" min={2} max={40} value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-full accent-[var(--color-peach-deep)]"
          />
          <div className="mt-4 h-12 flex items-center justify-center rounded-[16px] bg-[var(--color-cream)] border-[1.5px] border-[var(--color-border-warm)]">
            <span
              className="rounded-full"
              style={{ width: brushSize, height: brushSize, backgroundColor: brushColor }}
            />
          </div>
        </Section>
        <p className="text-xs text-[var(--color-cocoa-70)]">
          Draw straight on the canvas. Switch to Select to move or recolor your doodles.
        </p>
      </>
    );
  }

  if (selectedTool === 'elements') {
    body = (
      <>
        <Section title="Color">
          <ColorPicker value={color} onChange={pickColor} />
        </Section>
        <Section title="Shapes">
          <div className="grid grid-cols-2 gap-3">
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
                className="py-4 rounded-[16px] border-[1.5px] border-[var(--color-border-warm)] bg-[var(--color-cream)] text-[var(--color-cocoa)] font-semibold hover:border-[var(--color-peach-deep)] hover:bg-[var(--color-peach-soft)] transition disabled:opacity-50"
              >
                {el.label}
              </button>
            ))}
          </div>
        </Section>
        <Section title="Desain Orisinal Brand">
          {brandAssets.length === 0 ? (
            <p className="text-xs text-[var(--color-cocoa-70)]">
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
      <p className="text-sm text-[var(--color-cocoa-70)]">
        Photobooth is not available yet. Use Upload to add a photo for now.
      </p>
    );
  }

  return (
    <aside className="w-72 shrink-0 bg-[var(--color-paper)] border-l-[1.5px] border-[var(--color-border-warm)] p-5 overflow-y-auto">
      {body}
    </aside>
  );
}