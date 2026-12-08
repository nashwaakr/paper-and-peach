'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SiteFooter() {
  const pathname = usePathname();

  if (pathname === '/' || pathname?.startsWith('/admin') || pathname?.startsWith('/studio')) {
    return null;
  }

  return (
    <footer className="mt-auto w-full max-w-full overflow-x-clip border-t border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
          {/* Logo Bulat Editorial 120px + Identitas & Kontak */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <Link
              href="/"
              className="inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)] w-fit"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-full.svg"
                alt="Logo Paper and Peach"
                width={120}
                height={120}
                className="w-[120px] h-[120px] aspect-square shrink-0"
              />
            </Link>

            <div className="max-w-sm">
              <p className="font-heading font-extrabold text-xl tracking-[-0.04em] uppercase text-[var(--ink)]">
                PAPER &amp; PEACH
              </p>
              <p className="text-sm text-[var(--mute)] mt-1 leading-relaxed">
                Cetak pin custom, stiker die-cut, dan photobooth langsung dari browser. Pesan tanpa perlu login.
              </p>
              <p className="text-xs text-[var(--mute)] mt-2.5">
                Surabaya · Cetak 300 DPI · Kirim ke seluruh Indonesia
              </p>
            </div>
          </div>

          {/* Tautan Navigasi Footer */}
          <nav
            aria-label="Tautan footer"
            className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--ink)]"
          >
            <Link href="/shop" className="min-h-[44px] inline-flex items-center hover:underline underline-offset-4">
              Shop
            </Link>
            <Link href="/studio" className="min-h-[44px] inline-flex items-center hover:underline underline-offset-4">
              Design Studio
            </Link>
            <Link href="/photobooth" className="min-h-[44px] inline-flex items-center hover:underline underline-offset-4">
              Photobooth
            </Link>
            <Link href="/size-guide" className="min-h-[44px] inline-flex items-center hover:underline underline-offset-4">
              Panduan Ukuran
            </Link>
            <Link href="/account" className="min-h-[44px] inline-flex items-center hover:underline underline-offset-4">
              Lacak Pesanan
            </Link>
            <Link
              href="/admin"
              className="min-h-[44px] inline-flex items-center text-[var(--mute)] hover:text-[var(--ink)]"
            >
              Admin
            </Link>
          </nav>
        </div>

        <div className="mt-8 pt-5 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--mute)]">
          <span>© {new Date().getFullYear()} Paper and Peach. Seluruh hak cipta dilindungi.</span>
          <span>Sticker Packs &amp; Pins · Pesan langsung tanpa login</span>
        </div>
      </div>
    </footer>
  );
}
