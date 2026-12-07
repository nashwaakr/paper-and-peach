'use client';
import React from 'react';
import type { HomeCatalogItem } from '@/lib/homeCatalog';

interface Merch3DCardProps {
  item: HomeCatalogItem;
  width: number;
  height: number;
  isInteractive: boolean;
  onRegisterCard: (el: HTMLDivElement | null) => void;
  onRegisterFlip: (el: HTMLDivElement | null) => void;
  onRegisterFoil: (el: HTMLDivElement | null) => void;
  onRegisterShadow: (el: HTMLDivElement | null) => void;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onKeyActivate: () => void;
}

const HEART_PATH =
  'M60 106 C56 102 8 68 8 34 C8 16 21 6 36 6 C46 6 55 12 60 20 C65 12 74 6 84 6 C99 6 112 16 112 34 C112 68 64 102 60 106 Z';

const DIE_CUT_STAR_PATH =
  'M60 4 L71 17 L88 12 L92 29 L109 35 L103 52 L114 66 L100 77 L102 95 L84 97 L76 113 L60 106 L44 113 L36 97 L18 95 L20 77 L6 66 L17 52 L11 35 L28 29 L32 12 L49 17 Z';

const DIE_CUT_BADGE_PATH =
  'M60 6 C86 6 110 22 110 54 C110 86 88 112 60 112 C32 112 10 86 10 54 C10 22 34 6 60 6 Z';

/** Ikon peniti logam realistis untuk sisi belakang pin button badge. */
function SafetyPinBackSvg({ sizeLabel }: { sizeLabel: string }) {
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      {/* Lingkaran cekungan belakang pin logam */}
      <circle cx="60" cy="60" r="46" fill="none" stroke="#141414" strokeOpacity="0.18" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="42" fill="none" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1" />
      {/* Pengait peniti kiri */}
      <rect x="20" y="55" width="12" height="10" rx="3" fill="#7A7873" stroke="#141414" strokeOpacity="0.35" strokeWidth="1" />
      {/* Batang jarum peniti */}
      <line x1="28" y1="60" x2="92" y2="60" stroke="#4D4B47" strokeWidth="3.2" strokeLinecap="round" />
      <line x1="30" y1="59" x2="90" y2="59" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1" strokeLinecap="round" />
      {/* Per / koil kanan peniti */}
      <circle cx="92" cy="60" r="6" fill="none" stroke="#4D4B47" strokeWidth="3" />
      <circle cx="92" cy="60" r="2.2" fill="#D4D2CC" />
      {/* Cap stempel ukuran */}
      <text
        x="60"
        y="37"
        textAnchor="middle"
        fill="#141414"
        fillOpacity="0.72"
        fontSize="8"
        fontWeight="700"
        letterSpacing="0.8"
      >
        PAPER AND PEACH
      </text>
      <text
        x="60"
        y="86"
        textAnchor="middle"
        fill="#141414"
        fillOpacity="0.72"
        fontSize="9"
        fontWeight="700"
      >
        {sizeLabel}
      </text>
    </svg>
  );
}

/** 1. MOCKUP 3D PIN BULAT (25mm Matte, 32mm Glossy, 58mm Holographic) */
function RoundPin3D({
  item,
  diameter,
  onRegisterFoil,
}: {
  item: HomeCatalogItem;
  diameter: number;
  onRegisterFoil: (el: HTMLDivElement | null) => void;
}) {
  const isHolo = item.finish === 'holographic';
  const isGlossy = item.finish === 'glossy';
  const rimSlices = [-5, -3, -1, 1, 3, 5];

  return (
    <div
      style={{ width: diameter, height: diameter, transformStyle: 'preserve-3d' }}
      className="relative"
    >
      {/* Ketebalan silinder logam pin (stacked metallic rings) */}
      {rimSlices.map((z) => (
        <div
          key={z}
          aria-hidden="true"
          style={{
            transform: `translateZ(${z}px)`,
            background:
              z < 0
                ? 'linear-gradient(135deg, #8F8D88 0%, #C6C4BE 50%, #7C7A75 100%)'
                : 'linear-gradient(135deg, #E2E0DA 0%, #B3B1AB 50%, #94928D 100%)',
          }}
          className="absolute inset-0 rounded-full border border-black/15"
        />
      ))}

      {/* Sisi Depan Pin Bulat */}
      <div
        style={{
          transform: 'translateZ(6.5px)',
          backfaceVisibility: 'hidden',
          backgroundColor: item.coverBg,
          color: item.coverInk,
          boxShadow:
            'inset 0 3px 8px rgba(255,255,255,0.45), inset 0 -7px 14px rgba(0,0,0,0.28)',
        }}
        className="absolute inset-0 rounded-full border-[2px] border-white/60 overflow-hidden flex flex-col items-center justify-center p-3 text-center"
      >
        {/* Jika desain orisinal brand diunggah admin, tampilkan karya aslinya penuh di permukaan pin */}
        {item.customImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.customImageUrl}
            alt={item.title}
            width={diameter}
            height={diameter}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <>
        {/* Artwork khas tiap varian pin */}
        {item.id === 'pin-32-round' && (
          <div className="relative z-10 flex flex-col items-center">
            <span className="text-[9px] font-semibold uppercase tracking-[0.08em] opacity-85">
              Glossy Pin
            </span>
            <span className="font-heading font-bold text-[26px] sm:text-[30px] leading-[0.88] tracking-[-0.045em] mt-0.5">
              32mm
            </span>
            <span className="mt-1.5 px-2 py-0.5 rounded-full bg-[#141414] text-white text-[8px] font-semibold">
              CUSTOM
            </span>
          </div>
        )}

        {item.id === 'pin-25-mini' && (
          <div className="relative z-10 flex flex-col items-center">
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-[-18px] w-[calc(100%+36px)] h-[calc(100%+36px)] pointer-events-none"
              aria-hidden="true"
            >
              <circle cx="50" cy="50" r="38" fill="none" stroke="#141414" strokeOpacity="0.18" strokeWidth="1" />
              <circle cx="50" cy="50" r="26" fill="none" stroke="#141414" strokeOpacity="0.14" strokeWidth="1" />
            </svg>
            <span className="w-2.5 h-2.5 rounded-full bg-[#141414] mb-1.5" aria-hidden="true" />
            <span className="font-heading font-bold text-lg sm:text-xl leading-none tracking-[-0.04em]">
              25mm
            </span>
            <span className="text-[8px] font-semibold uppercase tracking-[0.06em] mt-0.5 opacity-80">
              Mini Matte
            </span>
          </div>
        )}

        {item.id === 'pin-58-holo' && (
          <>
            {/* Garis spektrum holo geometris */}
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
              aria-hidden="true"
            >
              <circle cx="60" cy="60" r="46" fill="none" stroke="#E4FF45" strokeWidth="1" strokeDasharray="4 4" />
              <circle cx="60" cy="60" r="34" fill="none" stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.5" />
            </svg>
            <div className="relative z-10 flex flex-col items-center">
              <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/90">
                Holographic
              </span>
              <span
                className="font-heading font-bold text-[28px] sm:text-[34px] leading-[0.88] tracking-[-0.045em] mt-0.5"
                style={{ color: item.coverInk }}
              >
                58mm
              </span>
              <span className="mt-1 text-[8px] font-semibold tracking-[0.08em] text-white/90 uppercase">
                Foil Pin
              </span>
            </div>
          </>
        )}
          </>
        )}

        {/* Finish Overlay: Glossy Dome / Matte Satin / Live Holographic Foil */}
        {isGlossy && (
          <div aria-hidden="true" className="absolute inset-0 glossy-dome-sheen pointer-events-none" />
        )}
        {item.finish === 'matte' && (
          <div aria-hidden="true" className="absolute inset-0 matte-satin-sheen pointer-events-none" />
        )}
        {isHolo && (
          <>
            <div
              ref={onRegisterFoil}
              aria-hidden="true"
              className="absolute inset-0 holo-foil-overlay pointer-events-none"
            />
            <div aria-hidden="true" className="absolute inset-0 glossy-dome-sheen opacity-65 pointer-events-none" />
          </>
        )}
      </div>

      {/* Sisi Belakang Pin: Plat Logam + Peniti */}
      <div
        aria-hidden="true"
        style={{
          transform: 'translateZ(-6.5px) rotateY(180deg)',
          backfaceVisibility: 'hidden',
          background:
            'radial-gradient(circle at 35% 30%, #ECEAE4 0%, #D2D0CA 55%, #B0AEA8 100%)',
        }}
        className="absolute inset-0 rounded-full border-2 border-[#8F8D88] overflow-hidden"
      >
        <SafetyPinBackSvg sizeLabel={item.sizeLabel} />
      </div>
    </div>
  );
}

/** 2. MOCKUP 3D PIN HATI (Heart 44mm Glossy) */
function HeartPin3D({ item, size }: { item: HomeCatalogItem; size: number }) {
  const rimSlices = [-4, -2, 0, 2, 4];

  return (
    <div style={{ width: size, height: size, transformStyle: 'preserve-3d' }} className="relative">
      {/* Ekstrusi ketebalan logam bentuk hati */}
      {rimSlices.map((z) => (
        <svg
          key={z}
          viewBox="0 0 120 114"
          aria-hidden="true"
          style={{ transform: `translateZ(${z}px)` }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d={HEART_PATH}
            fill={z < 0 ? '#9E9C96' : '#D4D2CC'}
            stroke="#6F6D68"
            strokeWidth="2"
          />
        </svg>
      ))}

      {/* Sisi Depan Pin Hati Glossy */}
      <div
        style={{ transform: 'translateZ(5.5px)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0"
      >
        <svg viewBox="0 0 120 114" className="w-full h-full">
          <defs>
            <clipPath id={`heart-clip-${item.id}`}>
              <path d={HEART_PATH} />
            </clipPath>
          </defs>
          <path d={HEART_PATH} fill={item.coverBg} stroke="#FFFFFF" strokeWidth="3" />
          <g clipPath={`url(#heart-clip-${item.id})`}>
            {item.customImageUrl ? (
              <image
                href={item.customImageUrl}
                x="0"
                y="0"
                width="120"
                height="114"
                preserveAspectRatio="xMidYMid slice"
              />
            ) : (
              <circle cx="60" cy="96" r="36" fill="#F0E84B" />
            )}
            {/* Kilau dome glossy di dua lengkung atas hati */}
            <ellipse cx="36" cy="24" rx="18" ry="9" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-18 36 24)" />
            <ellipse cx="83" cy="24" rx="15" ry="7" fill="#FFFFFF" fillOpacity="0.32" transform="rotate(18 83 24)" />
          </g>
          {!item.customImageUrl && (
            <>
              <text
                x="60"
                y="50"
                textAnchor="middle"
                fill={item.coverInk}
                fontSize="16"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-heading)', letterSpacing: '-0.04em' }}
              >
                HEART
              </text>
              <text
                x="60"
                y="68"
                textAnchor="middle"
                fill={item.coverInk}
                fontSize="13"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                44mm
              </text>
              <text
                x="60"
                y="84"
                textAnchor="middle"
                fill={item.coverInk}
                fontSize="7.5"
                fontWeight="600"
              >
                GLOSSY PIN
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Sisi Belakang Pin Hati: Plat Logam + Peniti */}
      <div
        aria-hidden="true"
        style={{
          transform: 'translateZ(-5.5px) rotateY(180deg)',
          backfaceVisibility: 'hidden',
        }}
        className="absolute inset-0"
      >
        <svg viewBox="0 0 120 114" className="w-full h-full">
          <path d={HEART_PATH} fill="#D6D4CE" stroke="#8C8A85" strokeWidth="2.5" />
          <rect x="26" y="45" width="10" height="8" rx="2" fill="#7A7873" />
          <line x1="34" y1="49" x2="86" y2="49" stroke="#4D4B47" strokeWidth="3" strokeLinecap="round" />
          <circle cx="86" cy="49" r="5" fill="none" stroke="#4D4B47" strokeWidth="2.6" />
          <text x="60" y="76" textAnchor="middle" fill="#141414" fillOpacity="0.72" fontSize="9" fontWeight="700">
            HEART 44MM
          </text>
        </svg>
      </div>
    </div>
  );
}

/** 3. MOCKUP 3D PIN KOTAK (Square 44mm Matte) */
function SquarePin3D({ item, size }: { item: HomeCatalogItem; size: number }) {
  const rimSlices = [-4, -2, 0, 2, 4];

  return (
    <div style={{ width: size, height: size, transformStyle: 'preserve-3d' }} className="relative">
      {rimSlices.map((z) => (
        <div
          key={z}
          aria-hidden="true"
          style={{
            transform: `translateZ(${z}px)`,
            background: z < 0 ? '#9B9994' : '#D5D3CD',
          }}
          className="absolute inset-0 rounded-[22px] border border-black/15"
        />
      ))}

      {/* Sisi Depan Pin Kotak Matte */}
      <div
        style={{
          transform: 'translateZ(5.5px)',
          backfaceVisibility: 'hidden',
          backgroundColor: item.coverBg,
          color: item.coverInk,
          boxShadow: 'inset 0 2px 5px rgba(255,255,255,0.7), inset 0 -5px 10px rgba(0,0,0,0.12)',
        }}
        className="absolute inset-0 rounded-[22px] border-2 border-[#E2DFD7] p-3.5 flex flex-col justify-between overflow-hidden"
      >
        {item.customImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.customImageUrl}
            alt={item.title}
            width={size}
            height={size}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <>
            <div>
              <span className="text-[9px] font-semibold uppercase tracking-[0.06em] text-[#5C5953]">
                Matte Pin
              </span>
              <p className="font-heading font-bold text-[22px] leading-[0.9] tracking-[-0.045em] mt-0.5">
                Kotak
                <br />
                44mm
              </p>
            </div>
            <div className="flex items-end justify-between">
              <span aria-hidden="true" className="w-6 h-6 rounded-[4px] bg-[#EA431B]" />
              <span className="text-[9px] font-semibold text-[#5C5953]">Soft Matte</span>
            </div>
          </>
        )}
        <div aria-hidden="true" className="absolute inset-0 matte-satin-sheen pointer-events-none" />
      </div>

      {/* Sisi Belakang Pin Kotak */}
      <div
        aria-hidden="true"
        style={{
          transform: 'translateZ(-5.5px) rotateY(180deg)',
          backfaceVisibility: 'hidden',
          background: 'linear-gradient(135deg, #ECEAE4 0%, #CECCC6 100%)',
        }}
        className="absolute inset-0 rounded-[22px] border-2 border-[#8F8D88] overflow-hidden"
      >
        <SafetyPinBackSvg sizeLabel="44mm" />
      </div>
    </div>
  );
}

/** 4. MOCKUP 3D STIKER DIE-CUT (Matte Starburst & Holo Vinyl Badge) */
function DieCutSticker3D({
  item,
  size,
  onRegisterFoil,
}: {
  item: HomeCatalogItem;
  size: number;
  onRegisterFoil: (el: HTMLDivElement | null) => void;
}) {
  const isHolo = item.finish === 'holographic';
  const path = isHolo ? DIE_CUT_BADGE_PATH : DIE_CUT_STAR_PATH;
  const clipId = `diecut-clip-${item.id}`;

  return (
    <div style={{ width: size, height: size, transformStyle: 'preserve-3d' }} className="relative">
      {/* Lapisan kertas backing liner tipis */}
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        style={{ transform: 'translateZ(-2.5px)' }}
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <path d={path} fill="#DFDCD3" stroke="#BDBAB0" strokeWidth="2" />
      </svg>

      {/* Lapisan tengah vinyl putih */}
      <svg
        viewBox="0 0 120 120"
        aria-hidden="true"
        style={{ transform: 'translateZ(0px)' }}
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <path d={path} fill="#FFFFFF" stroke="#E8E5DC" strokeWidth="2" />
      </svg>

      {/* Sisi Depan Stiker Die-Cut */}
      <div
        style={{ transform: 'translateZ(2.5px)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0"
      >
        {item.customImageUrl ? (
          <div className="relative w-full h-full flex items-center justify-center p-2">
            <div
              style={{ backgroundColor: item.coverBg }}
              className="relative w-full h-full rounded-[24px] border-[5px] border-white shadow-[0_6px_14px_rgba(20,20,20,0.16)] overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.customImageUrl}
                alt={item.title}
                width={size}
                height={size}
                className="w-full h-full object-cover"
              />
              {isHolo && (
                <div
                  ref={onRegisterFoil}
                  aria-hidden="true"
                  className="absolute inset-0 holo-foil-overlay opacity-75 pointer-events-none"
                />
              )}
            </div>
          </div>
        ) : isHolo ? (
          <div className="relative w-full h-full">
            <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_4px_10px_rgba(20,20,20,0.14)]">
              <defs>
                <clipPath id={clipId}>
                  <path d={path} />
                </clipPath>
                <linearGradient id={`holo-grad-${item.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F5EE84" />
                  <stop offset="28%" stopColor="#B8F3D8" />
                  <stop offset="56%" stopColor="#BFD9FF" />
                  <stop offset="80%" stopColor="#E6C9FF" />
                  <stop offset="100%" stopColor="#FFE066" />
                </linearGradient>
              </defs>
              {/* Tepi potong putih tebal khas stiker die-cut */}
              <path d={path} fill="#FFFFFF" stroke="#141414" strokeOpacity="0.14" strokeWidth="1.5" />
              <g transform="translate(60 60) scale(0.86) translate(-60 -60)">
                <path d={path} fill={`url(#holo-grad-${item.id})`} />
                {[18, 28, 38, 48].map((r) => (
                  <circle
                    key={r}
                    cx="60"
                    cy="62"
                    r={r}
                    fill="none"
                    stroke="#141414"
                    strokeOpacity="0.18"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                ))}
              </g>
              <text
                x="60"
                y="50"
                textAnchor="middle"
                fill="#141414"
                fontSize="17"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-heading)', letterSpacing: '-0.04em' }}
              >
                HOLO
              </text>
              <text
                x="60"
                y="68"
                textAnchor="middle"
                fill="#141414"
                fontSize="14"
                fontWeight="700"
                style={{ fontFamily: 'var(--font-heading)', letterSpacing: '-0.03em' }}
              >
                VINYL
              </text>
              <text x="60" y="84" textAnchor="middle" fill="#141414" fontSize="8" fontWeight="600">
                DIE-CUT 44MM
              </text>
            </svg>
            {/* Lapisan kilau prismatik holo aktif */}
            <div
              ref={onRegisterFoil}
              aria-hidden="true"
              className="absolute inset-[10%] rounded-full holo-foil-overlay opacity-80 pointer-events-none"
            />
          </div>
        ) : (
          <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-[0_4px_10px_rgba(20,20,20,0.14)]">
            {/* Tepi potong putih tebal khas stiker die-cut */}
            <path d={path} fill="#FFFFFF" stroke="#141414" strokeOpacity="0.14" strokeWidth="1.5" />
            <g transform="translate(60 60) scale(0.84) translate(-60 -60)">
              <path d={path} fill={item.coverBg} />
              <path d="M18 46 Q45 34 72 52 T104 42" fill="none" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.5" />
              <path d="M16 72 Q48 60 76 78 T106 68" fill="none" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1.5" />
            </g>
            <text
              x="60"
              y="55"
              textAnchor="middle"
              fill={item.coverInk}
              fontSize="14"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-heading)', letterSpacing: '-0.04em' }}
            >
              DIE-CUT
            </text>
            <text
              x="60"
              y="72"
              textAnchor="middle"
              fill={item.coverInk}
              fontSize="11"
              fontWeight="600"
            >
              MATTE 32MM
            </text>
          </svg>
        )}
      </div>

      {/* Sisi Belakang Stiker: Kertas Peel-Off Liner dengan garis belah */}
      <div
        aria-hidden="true"
        style={{ transform: 'translateZ(-3px) rotateY(180deg)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0"
      >
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <path d={path} fill="#FBFAF6" stroke="#141414" strokeOpacity="0.2" strokeWidth="1.5" />
          <line x1="16" y1="60" x2="104" y2="60" stroke="#141414" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="4 3" />
          <text x="60" y="51" textAnchor="middle" fill="#5C5953" fontSize="7.5" fontWeight="700">
            KELUPAS DI SINI
          </text>
          <text x="60" y="73" textAnchor="middle" fill="#141414" fontSize="7.5" fontWeight="700">
            VINYL {item.finish.toUpperCase()}
          </text>
        </svg>
      </div>
    </div>
  );
}

/** 5. MOCKUP 3D LEMBAR STIKER A5 KISS-CUT */
function StickerSheetA53D({
  item,
  width,
  height,
}: {
  item: HomeCatalogItem;
  width: number;
  height: number;
}) {
  const sheetW = Math.round(width * 0.92);
  const sheetH = Math.round(height * 0.98);

  return (
    <div style={{ width: sheetW, height: sheetH, transformStyle: 'preserve-3d' }} className="relative">
      <div
        aria-hidden="true"
        style={{ transform: 'translateZ(-2px)' }}
        className="absolute inset-0 rounded-[6px] bg-[#E2DFD6] border border-black/10"
      />

      {/* Sisi Depan Lembar A5 */}
      <div
        style={{ transform: 'translateZ(2px)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0 rounded-[6px] bg-[#FBFAF6] border border-black/15 p-2.5 flex flex-col justify-between overflow-hidden"
      >
        <div className="flex items-center justify-between text-[8px] font-semibold uppercase tracking-[0.06em] text-[#5C5953]">
          <span>A5 Sheet</span>
          <span>Kiss-Cut</span>
        </div>

        {item.customImageUrl ? (
          <div className="my-auto py-1 flex-1 flex items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.customImageUrl}
              alt={item.title}
              width={sheetW - 20}
              height={sheetH - 44}
              className="w-full h-full object-contain rounded-[4px]"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 my-auto py-1">
          {/* Stiker bulat biru */}
          <div className="aspect-square rounded-full bg-white p-1 border border-dashed border-black/30 shadow-xs flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-[#1B4FE0] text-white font-heading font-bold text-[10px] flex items-center justify-center">
              PIN
            </div>
          </div>
          {/* Stiker kotak kuning */}
          <div className="aspect-square rounded-[8px] bg-white p-1 border border-dashed border-black/30 shadow-xs flex items-center justify-center">
            <div className="w-full h-full rounded-[5px] bg-[#F0E84B] text-[#141414] font-heading font-bold text-[10px] flex items-center justify-center">
              A5
            </div>
          </div>
          {/* Stiker pill panjang vermilion */}
          <div className="col-span-2 h-7 rounded-full bg-white p-0.5 border border-dashed border-black/30 shadow-xs flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-[#EA431B] text-[#141414] font-heading font-bold text-[9px] flex items-center justify-center">
              PAPER AND PEACH
            </div>
          </div>
          {/* Stiker hijau & lilac */}
          <div className="h-8 rounded-[6px] bg-white p-0.5 border border-dashed border-black/30 shadow-xs flex items-center justify-center">
            <div className="w-full h-full rounded-[4px] bg-[#1B4B36] text-white font-heading font-bold text-[9px] flex items-center justify-center">
              CUT
            </div>
          </div>
          <div className="h-8 rounded-full bg-white p-0.5 border border-dashed border-black/30 shadow-xs flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-[#C9B5E8] text-[#141414] font-heading font-bold text-[9px] flex items-center justify-center">
              300
            </div>
          </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[8px] font-medium text-[#5C5953]">
          <span>Glossy</span>
          <span className="font-heading font-bold text-[#141414]">Rp15.000</span>
        </div>

        <div aria-hidden="true" className="absolute inset-0 glossy-dome-sheen opacity-55 pointer-events-none" />
      </div>

      {/* Sisi Belakang Lembar A5 */}
      <div
        aria-hidden="true"
        style={{ transform: 'translateZ(-2.5px) rotateY(180deg)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0 rounded-[6px] bg-[#F4F1EA] border border-black/15 p-3 flex flex-col justify-between text-[#5C5953]"
      >
        <span className="text-[8px] font-bold uppercase tracking-[0.06em]">Kertas Backing A5</span>
        <p className="font-heading font-bold text-xs text-[#141414] leading-tight">
          Kiss-Cut Sheet
          <br />
          148 x 210 mm
        </p>
        <span className="text-[8px]">Siap kelupas · 300 DPI</span>
      </div>
    </div>
  );
}

/** 6. MOCKUP 3D CETAKAN PHOTOBOOTH (4-Cut Strip & 2x2 Polaroid Grid) */
function PhotoboothPrint3D({
  item,
  width,
  height,
}: {
  item: HomeCatalogItem;
  width: number;
  height: number;
}) {
  const isStrip = item.id === 'photobooth-strip4';
  const printW = isStrip ? Math.round(width * 0.64) : Math.round(width * 0.96);
  const printH = isStrip ? Math.round(height * 1.06) : Math.round(width * 1.12);

  return (
    <div style={{ width: printW, height: printH, transformStyle: 'preserve-3d' }} className="relative">
      {/* Ketebalan kertas foto 260gsm */}
      <div
        aria-hidden="true"
        style={{ transform: 'translateZ(-2px)' }}
        className="absolute inset-0 rounded-[4px] bg-[#DAD7CE] border border-black/10"
      />

      {/* Sisi Depan Cetakan Foto Glossy */}
      {isStrip ? (
        <div
          style={{ transform: 'translateZ(2px)', backfaceVisibility: 'hidden' }}
          className="absolute inset-0 rounded-[4px] bg-[#1B4B36] border border-black/15 p-2 pb-2.5 flex flex-col gap-1.5 overflow-hidden"
        >
          {/* 4 frame foto bertumpuk dengan tone filter nyata photobooth */}
          {[
            { bg: '#F4EAE0', fg: '#4A2C2A', tag: '01' },
            { bg: '#F9D8C5', fg: '#5A3222', tag: '02' },
            { bg: '#E3E3E3', fg: '#2A2A2A', tag: '03' },
            { bg: '#EFE3C2', fg: '#4A3B22', tag: '04' },
          ].map((frame) => (
            <div
              key={frame.tag}
              style={{ backgroundColor: frame.bg }}
              className="flex-1 rounded-[2px] relative overflow-hidden flex items-end justify-center border border-white/25"
            >
              {/* Siluet pose minimalis di tiap frame */}
              <svg viewBox="0 0 60 36" className="w-full h-full" aria-hidden="true">
                <circle cx="30" cy="14" r="6" fill={frame.fg} fillOpacity="0.28" />
                <path d="M16 36 C16 25 44 25 44 36 Z" fill={frame.fg} fillOpacity="0.22" />
              </svg>
              <span
                className="absolute top-0.5 right-1 text-[6px] font-mono font-bold"
                style={{ color: frame.fg }}
              >
                {frame.tag}
              </span>
            </div>
          ))}
          <div className="pt-0.5 text-center">
            <span className="font-heading font-bold text-[8px] tracking-[0.06em] uppercase text-white block leading-none">
              4-CUT BOOTH
            </span>
          </div>
          <div aria-hidden="true" className="absolute inset-0 glossy-dome-sheen opacity-60 pointer-events-none" />
        </div>
      ) : (
        <div
          style={{ transform: 'translateZ(2px)', backfaceVisibility: 'hidden' }}
          className="absolute inset-0 rounded-[4px] bg-[#FBFAF6] border border-black/15 p-2.5 pb-3 flex flex-col justify-between overflow-hidden"
        >
          <div className="grid grid-cols-2 gap-1.5 flex-1">
            {[
              { bg: '#EFE8DF', fg: '#262626', label: 'Normal' },
              { bg: '#FAD8C3', fg: '#4A2C2A', label: 'Peach' },
              { bg: '#DEDEDE', fg: '#1F1F1F', label: 'B&W' },
              { bg: '#F2E5C3', fg: '#473920', label: 'Vintage' },
            ].map((cell) => (
              <div
                key={cell.label}
                style={{ backgroundColor: cell.bg }}
                className="rounded-[2px] relative overflow-hidden border border-black/10 flex items-end justify-center"
              >
                <svg viewBox="0 0 50 50" className="w-full h-full" aria-hidden="true">
                  <circle cx="25" cy="19" r="7" fill={cell.fg} fillOpacity="0.28" />
                  <path d="M10 50 C10 34 40 34 40 50 Z" fill={cell.fg} fillOpacity="0.22" />
                </svg>
                <span
                  className="absolute top-1 left-1 text-[6px] font-semibold"
                  style={{ color: cell.fg }}
                >
                  {cell.label}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-2 flex items-center justify-between">
            <span className="font-heading font-bold text-[10px] tracking-[-0.03em] text-[#141414]">
              GRID 2x2
            </span>
            <span className="text-[8px] font-medium text-[#5C5953]">Photobooth</span>
          </div>
          <div aria-hidden="true" className="absolute inset-0 glossy-dome-sheen opacity-55 pointer-events-none" />
        </div>
      )}

      {/* Sisi Belakang Kertas Foto */}
      <div
        aria-hidden="true"
        style={{ transform: 'translateZ(-2.5px) rotateY(180deg)', backfaceVisibility: 'hidden' }}
        className="absolute inset-0 rounded-[4px] bg-[#F4F1EA] border border-black/15 p-2.5 flex flex-col justify-between text-[#5C5953]"
      >
        <span className="text-[7px] font-bold uppercase tracking-[0.06em]">Photo Paper</span>
        <span className="font-heading font-bold text-[10px] text-[#141414] leading-tight">
          Paper and Peach
        </span>
        <span className="text-[7px]">Diproses di browser</span>
      </div>
    </div>
  );
}

export function Merch3DCard({
  item,
  width,
  height,
  isInteractive,
  onRegisterCard,
  onRegisterFlip,
  onRegisterFoil,
  onRegisterShadow,
  onPointerDown,
  onPointerEnter,
  onPointerLeave,
  onKeyActivate,
}: Merch3DCardProps) {
  // Proporsi ukuran fisik nyata: pin 25mm lebih kecil, pin 58mm lebih besar
  const roundDiameter =
    item.id === 'pin-25-mini'
      ? Math.round(width * 0.78)
      : item.id === 'pin-58-holo'
        ? Math.round(width * 1.04)
        : Math.round(width * 0.92);

  const isCircularShadow = item.shape === 'round';

  return (
    <div
      ref={onRegisterCard}
      role="button"
      tabIndex={isInteractive ? 0 : -1}
      aria-label={`${item.title}, ${item.categoryLabel}, ${item.priceSummary}. Tekan Enter untuk melihat detail`}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onKeyActivate();
        }
      }}
      style={{
        width,
        height,
        marginLeft: -width / 2,
        marginTop: -height / 2,
        transformStyle: 'preserve-3d',
      }}
      className="absolute top-1/2 left-1/2 select-none touch-none will-change-transform flex items-center justify-center rounded-[12px]"
    >
      {/* Dynamic Floor Shadow menyesuaikan bentuk pin/stiker/foto */}
      <div
        ref={onRegisterShadow}
        aria-hidden="true"
        style={{
          width: isCircularShadow ? roundDiameter : width * 0.92,
          height: isCircularShadow ? roundDiameter : height * 0.92,
          transform: 'translateZ(-22px)',
          background:
            'radial-gradient(ellipse at center, rgba(20, 20, 20, 0.28) 0%, rgba(20, 20, 20, 0) 70%)',
          filter: 'blur(9px)',
        }}
        className={`absolute pointer-events-none ${isCircularShadow ? 'rounded-full' : 'rounded-[18px]'}`}
      />

      {/* Inner Flipping 3D Mockup Body (rotates 0deg -> 180deg when flipped in Focus View) */}
      <div
        ref={onRegisterFlip}
        style={{ transformStyle: 'preserve-3d', transform: 'rotateY(0deg)' }}
        className="relative flex items-center justify-center will-change-transform"
      >
        {item.category === 'pins' && item.shape === 'round' && (
          <RoundPin3D item={item} diameter={roundDiameter} onRegisterFoil={onRegisterFoil} />
        )}
        {item.category === 'pins' && item.shape === 'heart' && (
          <HeartPin3D item={item} size={Math.round(width * 0.98)} />
        )}
        {item.category === 'pins' && item.shape === 'square' && (
          <SquarePin3D item={item} size={Math.round(width * 0.9)} />
        )}
        {item.category === 'stickers' && item.shape === 'die-cut' && (
          <DieCutSticker3D item={item} size={Math.round(width * 1.02)} onRegisterFoil={onRegisterFoil} />
        )}
        {item.category === 'stickers' && item.shape === 'sheet' && (
          <StickerSheetA53D item={item} width={width} height={height} />
        )}
        {item.category === 'photobooth' && (
          <PhotoboothPrint3D item={item} width={width} height={height} />
        )}
      </div>
    </div>
  );
}
