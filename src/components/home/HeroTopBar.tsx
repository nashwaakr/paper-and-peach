'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';
import type { HomeCatalogItem } from '@/lib/homeCatalog';
import { useCartStore } from '@/store/useCartStore';
import { useHydrated } from '@/lib/useHydrated';

interface HeroTopBarProps {
  items: HomeCatalogItem[];
  categoryCount: number;
  cartAnchorRef: React.RefObject<HTMLAnchorElement | null>;
  onSelectSearchItem: (itemId: string) => void;
}

const PAGE_LINKS = [
  { href: '/shop', label: 'Shop' },
  { href: '/studio', label: 'Studio' },
  { href: '/photobooth', label: 'Photobooth' },
  { href: '/size-guide', label: 'Ukuran' },
  { href: '/account', label: 'Lacak' },
];

/** Menyorot potongan teks yang cocok dengan kata kunci pencarian memakai --highlight (#FFE066). */
function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--highlight)] text-[var(--ink)] rounded-[3px] px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function HeroTopBar({
  items,
  categoryCount,
  cartAnchorRef,
  onSelectSearchItem,
}: HeroTopBarProps) {
  const cartReady = useHydrated(useCartStore);
  const cartCount = useCartStore((s) => s.getItemCount());

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const trimmed = query.trim().toLowerCase();
  const matches = trimmed
    ? items.filter(
        (it) =>
          it.title.toLowerCase().includes(trimmed) ||
          it.categoryLabel.toLowerCase().includes(trimmed) ||
          it.sizeLabel.toLowerCase().includes(trimmed) ||
          it.finish.toLowerCase().includes(trimmed) ||
          it.description.toLowerCase().includes(trimmed)
      )
    : items.slice(0, 5);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMenuOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 sm:pt-4 flex items-start justify-between gap-3">
        {/* Left: Real Catalog Counter & Subtle Nav Links (hidden <760px) */}
        <div className="hidden md:flex flex-col gap-1.5 pointer-events-auto min-w-[210px]">
          <p className="text-xs font-medium text-[var(--mute)] leading-tight">
            {items.length} koleksi · {categoryCount} kategori
          </p>
          <nav
            aria-label="Navigasi halaman"
            className="flex items-center gap-3 text-xs font-medium text-[var(--ink)]"
          >
            {PAGE_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="py-1 hover:underline underline-offset-4">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Center: Editorial Logo Mark + Wordmark + 340px Search Pill */}
        <div className="flex flex-col items-center gap-2.5 pointer-events-auto flex-1 md:flex-initial w-full max-w-[340px]">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 min-h-[44px] py-0.5 group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-compact.svg"
              alt="Logo Paper and Peach"
              width={34}
              height={34}
              className="w-[34px] h-[34px] aspect-square shrink-0 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="font-heading font-extrabold text-[19px] sm:text-[21px] leading-none tracking-[-0.04em] uppercase text-[var(--ink)]">
              PAPER &amp; PEACH
            </span>
          </Link>

          <div ref={searchBoxRef} className="relative w-full md:w-[340px]">
            <label htmlFor="home-catalog-search" className="sr-only">
              Cari produk pin, stiker, atau photobooth
            </label>
            <Search
              className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="home-catalog-search"
              ref={searchInputRef}
              type="search"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches.length > 0) {
                  e.preventDefault();
                  onSelectSearchItem(matches[0].id);
                  setSearchOpen(false);
                  searchInputRef.current?.blur();
                }
              }}
              placeholder={`Cari dari ${items.length} produk...`}
              className="w-full h-11 md:h-10 pl-10 pr-10 rounded-full editorial-glass border border-[var(--line)] text-xs sm:text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:border-[var(--ink)] transition-colors"
            />
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center justify-center w-5 h-5 rounded-[6px] border border-[var(--line)] bg-white text-[10px] font-mono text-[var(--mute)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              /
            </kbd>

            {/* Real-Time Search Dropdown with #FFE066 Highlight */}
            {searchOpen && (
              <div
                role="listbox"
                aria-label="Hasil pencarian katalog"
                className="absolute top-full left-0 right-0 mt-2 rounded-[16px] bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow-card-hover)] p-1.5 max-h-64 overflow-y-auto z-50"
              >
                {matches.length === 0 ? (
                  <p className="px-3 py-3 text-xs text-[var(--mute)] text-center">
                    Belum ada produk yang cocok untuk &ldquo;{query}&rdquo;. Coba kata pin, stiker, atau photobooth.
                  </p>
                ) : (
                  matches.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        onSelectSearchItem(it.id);
                        setSearchOpen(false);
                        setQuery('');
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2.5 min-h-[44px] rounded-[10px] text-left hover:bg-[var(--paper)] transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-4 h-5 rounded-[2px] border border-black/15 shrink-0"
                          style={{ backgroundColor: it.coverBg }}
                        />
                        <span className="truncate text-xs font-medium text-[var(--ink)]">
                          <HighlightedText text={it.title} query={query} />
                        </span>
                      </span>
                      <span className="text-[11px] font-medium text-[var(--mute)] shrink-0">
                        <HighlightedText text={it.sizeLabel} query={query} />
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Keranjang Pill with Black Circle Badge + Mobile Menu */}
        <div className="flex items-center justify-end gap-2 pointer-events-auto md:min-w-[210px]">
          <Link
            ref={cartAnchorRef}
            href="/cart"
            aria-label={`Keranjang, ${cartReady ? cartCount : 0} item`}
            className="inline-flex items-center gap-2.5 pl-3.5 pr-1.5 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs sm:text-sm font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="min-w-[26px] h-[26px] px-1.5 rounded-full bg-[var(--ink)] text-white text-xs font-semibold flex items-center justify-center">
              {cartReady ? cartCount : 0}
            </span>
          </Link>

          <button
            type="button"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
          >
            {menuOpen ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Menu className="w-4 h-4" aria-hidden="true" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden pointer-events-auto mx-3 mt-2 rounded-[16px] bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow-card-hover)] p-3">
          <p className="px-3 pb-2 text-xs font-medium text-[var(--mute)]">
            {items.length} koleksi · {categoryCount} kategori
          </p>
          <nav aria-label="Navigasi mobile" className="grid grid-cols-2 gap-1.5">
            {PAGE_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-3 min-h-[44px] rounded-[10px] bg-[var(--paper)] text-sm font-medium text-[var(--ink)] hover:bg-[var(--highlight)] transition-colors flex items-center"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
