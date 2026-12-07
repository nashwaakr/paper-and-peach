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
    <footer className="mt-auto border-t border-[var(--line)] bg-[var(--surface)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <Link
              href="/"
              className="font-heading font-bold text-lg tracking-[-0.04em] text-[var(--ink)]"
            >
              Paper and Peach
            </Link>
            <p className="text-sm text-[var(--mute)] mt-1">
              Pin custom, stiker die-cut, dan photobooth online tanpa perlu akun.
            </p>
          </div>

          <nav aria-label="Tautan footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[var(--ink)]">
            <Link href="/shop" className="py-1 hover:underline underline-offset-4">Shop</Link>
            <Link href="/studio" className="py-1 hover:underline underline-offset-4">Design Studio</Link>
            <Link href="/photobooth" className="py-1 hover:underline underline-offset-4">Photobooth</Link>
            <Link href="/size-guide" className="py-1 hover:underline underline-offset-4">Panduan Ukuran</Link>
            <Link href="/account" className="py-1 hover:underline underline-offset-4">Lacak Pesanan</Link>
            <Link href="/admin" className="py-1 text-[var(--mute)] hover:text-[var(--ink)]">Admin</Link>
          </nav>
        </div>

        <div className="mt-8 pt-5 border-t border-[var(--line)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--mute)]">
          <span>© {new Date().getFullYear()} Paper and Peach</span>
          <span>Cetak 300 DPI · Pesan langsung tanpa login</span>
        </div>
      </div>
    </footer>
  );
}
