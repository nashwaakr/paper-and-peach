'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useCartStore } from '@/store/useCartStore';
import { useHydrated } from '@/lib/useHydrated';

const NAV_LINKS = [
  { href: '/', label: 'Beranda' },
  { href: '/shop', label: 'Shop' },
  { href: '/studio', label: 'Studio' },
  { href: '/photobooth', label: 'Photobooth' },
  { href: '/size-guide', label: 'Ukuran' },
  { href: '/account', label: 'Lacak' },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const cartReady = useHydrated(useCartStore);
  const itemCount = useCartStore((s) => s.getItemCount());

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  if (pathname === '/' || pathname?.startsWith('/admin')) return null;

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname?.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip editorial-glass border-b border-[var(--line)]">
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2 sm:gap-3 shrink-0 min-w-0 min-h-[44px] pr-2.5 sm:pr-4 border-r border-stone-300 group"
          onClick={() => setMobileOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-compact.svg"
            alt="Logo Paper and Peach"
            width={36}
            height={36}
            className="w-8 h-8 sm:w-9 sm:h-9 aspect-square shrink-0 transition-transform duration-200 group-hover:scale-105"
          />
          <span className="font-heading font-extrabold text-[15px] sm:text-[20px] leading-none tracking-[-0.04em] uppercase text-[var(--ink)] whitespace-nowrap">
            PAPER &amp; PEACH
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`px-3.5 py-2 min-h-[44px] inline-flex items-center rounded-full text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--ink)] text-white'
                    : 'text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/cart"
            onClick={() => setMobileOpen(false)}
            aria-label={`Keranjang, ${cartReady ? itemCount : 0} item`}
            className="inline-flex items-center gap-1.5 sm:gap-2.5 pl-2.5 sm:pl-3.5 pr-1.5 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs sm:text-sm font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-[var(--ink)] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="min-w-[24px] h-[24px] sm:min-w-[26px] sm:h-[26px] px-1.5 rounded-full bg-[var(--ink)] text-white text-xs font-semibold flex items-center justify-center">
              {cartReady ? itemCount : 0}
            </span>
          </Link>

          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
          >
            {mobileOpen ? (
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

      {mobileOpen && (
        <div className="md:hidden border-t border-[var(--line)] bg-[var(--surface)] px-4 py-3">
          <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`px-4 py-3 min-h-[44px] rounded-[12px] text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ink)] text-white'
                      : 'text-[var(--mute)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
