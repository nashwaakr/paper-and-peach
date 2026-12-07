'use client';
import React, { useEffect } from 'react';
import Link from 'next/link';
import {
  LayoutGrid,
  Inbox,
  Layers,
  Frame,
  History,
  Boxes,
  Settings,
  LogOut,
  ArrowLeft,
  X,
} from 'lucide-react';

export type AdminTab = 'overview' | 'orders' | 'designs' | 'frames' | 'history' | 'stock' | 'settings';

export interface AdminSidebarCounts {
  activeOrders: number;
  designs: number;
  frames: number;
  history: number;
  lowStock: number;
}

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  counts: AdminSidebarCounts;
  adminEmail: string | null;
  liveConnected: boolean;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  activeTab,
  onSelectTab,
  counts,
  adminEmail,
  liveConnected,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const items: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutGrid className="w-4 h-4" aria-hidden="true" /> },
    {
      id: 'orders',
      label: 'Pesanan Masuk',
      icon: <Inbox className="w-4 h-4" aria-hidden="true" />,
      count: counts.activeOrders,
    },
    {
      id: 'designs',
      label: 'Desain Orisinal',
      icon: <Layers className="w-4 h-4" aria-hidden="true" />,
      count: counts.designs,
    },
    {
      id: 'frames',
      label: 'Frame Photobooth',
      icon: <Frame className="w-4 h-4" aria-hidden="true" />,
      count: counts.frames,
    },
    {
      id: 'history',
      label: 'Riwayat Pesanan',
      icon: <History className="w-4 h-4" aria-hidden="true" />,
      count: counts.history,
    },
    {
      id: 'stock',
      label: 'Stok & Bahan',
      icon: <Boxes className="w-4 h-4" aria-hidden="true" />,
      count: counts.lowStock > 0 ? counts.lowStock : undefined,
    },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" aria-hidden="true" /> },
  ];

  const railContent = (
    <div className="flex flex-col h-full bg-[var(--surface)] border-r border-[var(--line)] p-5">
      {/* Wordmark */}
      <div className="flex items-center justify-between gap-2 pb-5 mb-5 border-b border-[var(--line)]">
        <Link
          href="/admin"
          onClick={onCloseMobile}
          className="inline-flex items-center gap-2.5 min-h-[44px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-compact.svg"
            alt="Logo Paper and Peach"
            width={34}
            height={34}
            className="w-[34px] h-[34px] aspect-square shrink-0"
          />
          <span className="font-heading font-extrabold text-[17px] leading-none tracking-[-0.04em] uppercase text-[var(--ink)]">
            PAPER &amp; PEACH
          </span>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu sidebar"
          className="lg:hidden w-11 h-11 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--ink)]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Menu Navigasi */}
      <nav aria-label="Navigasi panel admin" className="flex flex-col gap-1.5 flex-1">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-3 px-4 min-h-[44px] rounded-full text-sm font-medium transition-colors ${
                active
                  ? 'bg-[var(--ink)] text-white'
                  : 'text-[var(--mute)] hover:bg-[var(--paper)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`min-w-[24px] h-6 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info & Logout */}
      <div className="pt-5 mt-5 border-t border-[var(--line)] flex flex-col gap-2.5">
        <div className="px-2 flex items-center gap-2 text-xs text-[var(--mute)]">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full ${
              liveConnected ? 'bg-[#1B4B36]' : 'bg-[var(--mute)]'
            }`}
          />
          <span>{liveConnected ? 'Supabase Realtime aktif' : 'Sinkronisasi manual'}</span>
        </div>

        {adminEmail && (
          <p className="px-2 text-xs font-medium text-[var(--ink)] truncate" title={adminEmail}>
            {adminEmail}
          </p>
        )}

        <Link
          href="/"
          className="flex items-center gap-2.5 px-3 min-h-[44px] rounded-full text-xs font-medium text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Lihat Toko</span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          className="flex items-center gap-2.5 px-3 min-h-[44px] rounded-full text-xs font-medium text-[var(--ink)] border border-[var(--line)] hover:border-[var(--ink)] hover:bg-[var(--paper)] transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar (Logout)</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-[100dvh] sticky top-0">
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/35 flex"
          onClick={onCloseMobile}
        >
          <div className="w-[280px] max-w-[85vw] h-full" onClick={(e) => e.stopPropagation()}>
            {railContent}
          </div>
        </div>
      )}
    </>
  );
}
