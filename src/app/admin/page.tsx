'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Download,
  Edit3,
  Eye,
  Menu,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import { formatPrice } from '@/lib/pricing';
import {
  buildDesignDownloadUrl,
  buildDownloadFilename,
  downloadDesignImage,
} from '@/lib/downloadDesign';
import { PAYMENT_METHODS } from '@/lib/config';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AdminSidebar, type AdminTab } from '@/components/admin/AdminSidebar';
import { OriginalDesignModal } from '@/components/admin/OriginalDesignModal';
import { PhotoboothFrameModal } from '@/components/admin/PhotoboothFrameModal';
import { QrisSettingsPanel } from '@/components/admin/QrisSettingsPanel';
import { RevenueBarChart, type PeriodKey } from '@/components/admin/RevenueBarChart';
import { ProductionCalendar } from '@/components/admin/ProductionCalendar';
import { OrderProportionDonut } from '@/components/admin/OrderProportionDonut';
import {
  ORDER_STATUS_LABEL,
  ORDER_STATUS_LIST,
  type Order,
  type OrderStatus,
} from '@/types/order';
import type { OriginalDesign } from '@/types/originalDesign';
import {
  getFrameLayoutSpec,
  getUniquePoseCount,
  type PhotoboothFrame,
} from '@/types/photoboothFrame';

type OrderTypeFilter = 'all' | 'original_brand' | 'custom_print';

function toWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

function getOrderTypeSummary(order: Order): 'original_brand' | 'custom_print' | 'mixed' {
  const hasOrig = order.items.some((i) => i.itemType === 'original_brand');
  const hasCustom = order.items.some((i) => i.itemType !== 'original_brand');
  if (hasOrig && hasCustom) return 'mixed';
  return hasOrig ? 'original_brand' : 'custom_print';
}

export default function AdminDashboardPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [designs, setDesigns] = useState<OriginalDesign[]>([]);
  const [frames, setFrames] = useState<PhotoboothFrame[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [schemaNotice, setSchemaNotice] = useState(false);

  const [period, setPeriod] = useState<PeriodKey>('6m');
  const [searchQuery, setSearchQuery] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<OrderTypeFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [designModalOpen, setDesignModalOpen] = useState(false);
  const [editingDesign, setEditingDesign] = useState<OriginalDesign | null>(null);

  const [frameModalOpen, setFrameModalOpen] = useState(false);
  const [editingFrame, setEditingFrame] = useState<PhotoboothFrame | null>(null);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [resiDraft, setResiDraft] = useState('');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!selectedOrderId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedOrderId(null);
        setConfirmDeleteOrderId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedOrderId]);

  const loadAllData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setLoadError('');
    }
    try {
      const [ordersRes, designsRes, framesRes] = await Promise.all([
        fetch('/api/orders', { cache: 'no-store' }),
        fetch('/api/original-designs', { cache: 'no-store' }),
        fetch('/api/photobooth-frames', { cache: 'no-store' }),
      ]);

      if (ordersRes.status === 401) {
        router.replace('/admin/login');
        return;
      }

      const ordersJson = (await ordersRes.json()) as { orders?: Order[]; error?: string };
      const designsJson = (await designsRes.json()) as {
        designs?: OriginalDesign[];
        error?: string;
        schemaMissing?: boolean;
      };
      const framesJson = (await framesRes.json()) as {
        frames?: PhotoboothFrame[];
        error?: string;
        schemaMissing?: boolean;
      };

      if (designsJson.schemaMissing || framesJson.schemaMissing || ordersJson.error?.includes('relation')) {
        setSchemaNotice(true);
      } else {
        setSchemaNotice(false);
      }

      if (ordersRes.ok && Array.isArray(ordersJson.orders)) {
        setOrders(ordersJson.orders);
        setLoadError('');
      } else if (ordersJson.error && !ordersJson.error.includes('relation')) {
        setLoadError(ordersJson.error);
      }

      if (Array.isArray(designsJson.designs)) {
        setDesigns(designsJson.designs);
      }
      if (Array.isArray(framesJson.frames)) {
        setFrames(framesJson.frames);
      }
    } catch {
      setLoadError('Tidak dapat terhubung ke server Supabase.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (getSupabaseEnv().isConfigured) {
        try {
          const supabase = createBrowserSupabaseClient();
          const { data } = await supabase.auth.getUser();
          if (active) setAdminEmail(data.user?.email ?? null);
        } catch {
          // Abaikan
        }
      }
      if (active) await loadAllData(true);
    };
    void init();

    // Supabase Realtime untuk sinkronisasi otomatis orders & original_designs
    let cleanup: (() => void) | null = null;
    if (getSupabaseEnv().isConfigured) {
      try {
        const supabase = createBrowserSupabaseClient();
        const channel = supabase
          .channel('admin-dashboard-live')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            (payload: { eventType?: string }) => {
              void loadAllData(true);
              if (payload.eventType === 'INSERT') {
                showToast('Pesanan baru masuk dari pembeli');
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'original_designs' },
            () => {
              void loadAllData(true);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'photobooth_frames' },
            () => {
              void loadAllData(true);
            }
          )
          .subscribe((status: string) => {
            if (active) setLiveConnected(status === 'SUBSCRIBED');
          });
        cleanup = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        // Realtime fallback
      }
    }

    return () => {
      active = false;
      cleanup?.();
    };
  }, [loadAllData, showToast]);

  const handleLogout = async () => {
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  };

  // Hitung metrik riil (0 data fiktif)
  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let originalUnitsSold = 0;
    let customUnitsSold = 0;
    let activeOrdersCount = 0;
    let historyCount = 0;

    for (const o of orders) {
      if (o.status === 'completed' || o.status === 'cancelled') {
        historyCount += 1;
      } else {
        activeOrdersCount += 1;
      }

      if (o.status !== 'cancelled') {
        totalRevenue += o.total;
        for (const it of o.items) {
          if (it.itemType === 'original_brand') originalUnitsSold += it.quantity;
          else customUnitsSold += it.quantity;
        }
      }
    }

    const lowStockCount = designs.filter((d) => d.stock <= 5).length;

    return {
      totalOrders: orders.length,
      totalRevenue,
      originalUnitsSold,
      customUnitsSold,
      activeOrdersCount,
      historyCount,
      lowStockCount,
    };
  }, [orders, designs]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (activeTab === 'orders' && (o.status === 'completed' || o.status === 'cancelled')) {
        return false;
      }
      if (activeTab === 'history' && o.status !== 'completed' && o.status !== 'cancelled') {
        return false;
      }
      if (selectedDate) {
        const key = (o.scheduledDate || o.createdAt).slice(0, 10);
        if (key !== selectedDate) return false;
      }
      if (orderTypeFilter !== 'all') {
        const hasMatch = o.items.some((it) =>
          orderTypeFilter === 'original_brand'
            ? it.itemType === 'original_brand'
            : it.itemType !== 'original_brand'
        );
        if (!hasMatch) return false;
      }
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.resi.toLowerCase().includes(q)
      );
    });
  }, [orders, activeTab, selectedDate, orderTypeFilter, searchQuery]);

  const filteredDesigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return designs;
    return designs.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.sizeLabel.toLowerCase().includes(q)
    );
  }, [designs, searchQuery]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  // Export CSV fungsional dari data riil Supabase
  const handleExportCsv = () => {
    const headers = ['Order ID', 'Tanggal', 'Jadwal Kirim', 'Pembeli', 'WhatsApp', 'Jenis', 'Status', 'Total', 'Resi'];
    const rows = orders.map((o) => {
      const kind = getOrderTypeSummary(o);
      const kindLabel =
        kind === 'original_brand' ? 'Orisinal Brand' : kind === 'mixed' ? 'Campuran' : 'Custom User';
      return [
        o.id,
        o.createdAt.slice(0, 10),
        o.scheduledDate ?? '',
        `"${o.customer.name.replace(/"/g, '""')}"`,
        o.customer.phone,
        kindLabel,
        ORDER_STATUS_LABEL[o.status],
        String(o.total),
        o.resi,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paper-and-peach-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export CSV selesai (${orders.length} baris pesanan)`);
  };

  const handlePatchOrder = async (
    orderId: string,
    payload: { status?: OrderStatus; resi?: string }
  ) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        showToast(data.error ?? 'Gagal memperbarui pesanan.');
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
      if (selectedOrderId === orderId) setResiDraft(data.order.resi);
      showToast(`Pesanan #${orderId} diperbarui`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        showToast('Gagal menghapus pesanan.');
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setSelectedOrderId(null);
      setConfirmDeleteOrderId(null);
      showToast(`Pesanan #${orderId} dihapus`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDesignPublish = async (design: OriginalDesign) => {
    setBusyId(design.id);
    try {
      const res = await fetch(`/api/original-designs/${encodeURIComponent(design.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !design.isPublished }),
      });
      const data = (await res.json()) as { design?: OriginalDesign; error?: string };
      if (!res.ok || !data.design) {
        showToast(data.error ?? 'Gagal mengubah status tayang.');
        return;
      }
      setDesigns((prev) => prev.map((d) => (d.id === design.id ? data.design! : d)));
      showToast(
        data.design.isPublished
          ? `${data.design.title} kini tayang di sisi User`
          : `${data.design.title} dipindahkan ke Draft`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateStock = async (design: OriginalDesign, nextStock: number) => {
    const safeStock = Math.max(0, nextStock);
    setBusyId(design.id);
    try {
      const res = await fetch(`/api/original-designs/${encodeURIComponent(design.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: safeStock }),
      });
      const data = (await res.json()) as { design?: OriginalDesign; error?: string };
      if (res.ok && data.design) {
        setDesigns((prev) => prev.map((d) => (d.id === design.id ? data.design! : d)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDesign = async (design: OriginalDesign) => {
    setBusyId(design.id);
    try {
      const res = await fetch(`/api/original-designs/${encodeURIComponent(design.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        showToast('Gagal menghapus desain.');
        return;
      }
      setDesigns((prev) => prev.filter((d) => d.id !== design.id));
      showToast(`${design.title} dihapus dari katalog`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFrameActive = async (frame: PhotoboothFrame) => {
    setBusyId(frame.id);
    try {
      const res = await fetch(`/api/photobooth-frames/${frame.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !frame.isActive }),
      });
      const data = (await res.json()) as { frame?: PhotoboothFrame; error?: string };
      if (!res.ok || !data.frame) {
        showToast(data.error ?? 'Gagal mengubah status frame.');
        return;
      }
      setFrames((prev) => prev.map((f) => (f.id === data.frame!.id ? data.frame! : f)));
      showToast(
        data.frame.isActive
          ? `${data.frame.name} aktif di Photobooth user`
          : `${data.frame.name} disembunyikan dari Photobooth`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFrame = async (frame: PhotoboothFrame) => {
    setBusyId(frame.id);
    try {
      const res = await fetch(`/api/photobooth-frames/${frame.id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('Gagal menghapus frame photobooth.');
        return;
      }
      setFrames((prev) => prev.filter((f) => f.id !== frame.id));
      showToast(`${frame.name} dihapus dari daftar frame`);
    } finally {
      setBusyId(null);
    }
  };

  const pageHeading: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Ringkasan Studio',
      subtitle: 'Pantau pesanan masuk, proporsi produk orisinal vs custom, dan jadwal pengiriman.',
    },
    orders: {
      title: 'Pesanan Masuk',
      subtitle: 'Pesanan aktif dari pembeli tamu. Perubahan status langsung terlihat di halaman Lacak.',
    },
    designs: {
      title: 'Desain Orisinal Brand',
      subtitle: 'Unggah dan publikasikan karya orisinal agar otomatis tampil di Beranda, Shop, dan Studio.',
    },
    frames: {
      title: 'Frame Photobooth',
      subtitle: 'Unggah frame PNG transparan dengan deteksi slot otomatis agar langsung tersedia di halaman Photobooth.',
    },
    history: {
      title: 'Riwayat Pesanan',
      subtitle: 'Arsip pesanan yang sudah selesai atau dibatalkan.',
    },
    stock: {
      title: 'Stok & Bahan',
      subtitle: 'Kelola ketersediaan stok tiap Desain Orisinal Brand. Stok berkurang otomatis saat dipesan.',
    },
    settings: {
      title: 'Pengaturan Supabase',
      subtitle: 'Status koneksi database, bucket storage, dan cadangan data.',
    },
  };

  return (
    <div className="min-h-[100dvh] flex bg-[var(--paper)] text-[var(--ink)]">
      {/* Toast Pill Hitam */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-[var(--ink)] text-white text-xs font-medium shadow-[var(--shadow-card-hover)]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="text-white/75 hover:text-white"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Left Sidebar Navigation */}
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        counts={{
          activeOrders: metrics.activeOrdersCount,
          designs: designs.length,
          frames: frames.length,
          history: metrics.historyCount,
          lowStock: metrics.lowStockCount,
        }}
        adminEmail={adminEmail}
        liveConnected={liveConnected}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-x-clip">
        {/* Top Dashboard Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-6 border-b border-[var(--line)]">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-medium text-[var(--ink)] shrink-0"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span>Menu</span>
            </button>

            <div>
              <h1 className="font-heading font-semibold text-2xl sm:text-3xl tracking-[-0.04em] text-[var(--ink)]">
                {pageHeading[activeTab].title}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                {pageHeading[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="header-period-filter" className="sr-only">
              Filter periode
            </label>
            <select
              id="header-period-filter"
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodKey)}
              className="h-11 px-4 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
            >
              <option value="month">Bulan ini</option>
              <option value="3m">3 Bulan</option>
              <option value="6m">6 Bulan</option>
              <option value="all">Semua</option>
            </select>

            <Button variant="secondary" size="sm" className="gap-1.5" onClick={handleExportCsv}>
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export Data</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setEditingDesign(null);
                setDesignModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Unggah Desain Orisinal</span>
            </Button>
          </div>
        </header>

        {/* Schema Setup Notice (muncul hanya jika tabel Supabase belum dibuat) */}
        {schemaNotice && (
          <div
            role="alert"
            className="mb-6 rounded-[16px] bg-[var(--highlight)] border border-[var(--ink)]/25 p-4 text-xs sm:text-sm text-[var(--ink)]"
          >
            <p className="font-heading font-bold">Skema database Supabase belum dijalankan.</p>
            <p className="mt-1">
              Salin dan jalankan file <code className="font-mono font-semibold">supabase/schema.sql</code> di SQL Editor dashboard Supabase, lalu klik tombol Muat Ulang.
            </p>
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-6 rounded-[16px] bg-[#F3DCDC] border border-[#B91C1C]/35 p-4 text-xs sm:text-sm text-[var(--ink)]"
          >
            {loadError}
          </div>
        )}

        {/* Asymmetric 2-Column Main Grid (~65% Left / ~35% Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.85fr)_minmax(310px,1fr)] gap-6 items-start">
          {/* LEFT COLUMN (~65%) */}
          <div className="flex flex-col gap-6 min-w-0">
            {/* 2x2 Real Metrics Cards */}
            <section aria-label="Metrik utama" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Highlight Accent Card (#FFE066 + #141414 -> 14.13:1 WCAG AA PASS) */}
              <div className="rounded-[20px] bg-[var(--highlight)] border border-[var(--ink)]/20 p-5 flex flex-col justify-between min-h-[124px]">
                <span className="text-xs font-medium text-[var(--ink)]">Total Pendapatan</span>
                <div>
                  <p className="font-heading font-bold text-3xl tracking-[-0.04em] text-[var(--ink)]">
                    {formatPrice(metrics.totalRevenue)}
                  </p>
                  <p className="text-xs text-[var(--ink)]/80 mt-1">
                    Dari seluruh pesanan non-batal
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between min-h-[124px]">
                <span className="text-xs font-medium text-[var(--mute)]">Total Pesanan</span>
                <div>
                  <p className="font-heading font-bold text-3xl tracking-[-0.04em] text-[var(--ink)]">
                    {metrics.totalOrders}
                  </p>
                  <p className="text-xs text-[var(--mute)] mt-1">
                    {metrics.activeOrdersCount} aktif · {metrics.historyCount} arsip
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between min-h-[124px]">
                <span className="text-xs font-medium text-[var(--mute)]">Produk Orisinal Terjual</span>
                <div>
                  <p className="font-heading font-bold text-3xl tracking-[-0.04em] text-[var(--ink)]">
                    {metrics.originalUnitsSold}
                    <span className="text-sm font-medium text-[var(--mute)] ml-1.5">pcs</span>
                  </p>
                  <p className="text-xs text-[var(--mute)] mt-1">
                    {designs.filter((d) => d.isPublished).length} desain sedang tayang
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-5 flex flex-col justify-between min-h-[124px]">
                <span className="text-xs font-medium text-[var(--mute)]">Pesanan Custom User</span>
                <div>
                  <p className="font-heading font-bold text-3xl tracking-[-0.04em] text-[var(--ink)]">
                    {metrics.customUnitsSold}
                    <span className="text-sm font-medium text-[var(--mute)] ml-1.5">pcs</span>
                  </p>
                  <p className="text-xs text-[var(--mute)] mt-1">
                    Dari Design Studio &amp; Photobooth
                  </p>
                </div>
              </div>
            </section>

            {/* TAB 1: RINGKASAN (Bar Chart + Latest Orders) */}
            {activeTab === 'overview' && (
              <>
                <RevenueBarChart orders={orders} period={period} onChangePeriod={setPeriod} />

                <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)]">
                      Pesanan Terbaru
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-medium text-[var(--ink)] underline underline-offset-4 min-h-[44px] px-2"
                    >
                      Lihat semua
                    </button>
                  </div>

                  {loading && orders.length === 0 ? (
                    <p className="text-sm text-[var(--mute)] py-8 text-center">Memuat pesanan...</p>
                  ) : orders.length === 0 ? (
                    <p className="text-sm text-[var(--mute)] py-8 text-center">
                      Belum ada pesanan masuk. Pesanan dari checkout tamu akan tampil otomatis di sini.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--line)]">
                      {orders.slice(0, 5).map((o) => {
                        const kind = getOrderTypeSummary(o);
                        return (
                          <div
                            key={o.id}
                            className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-semibold text-[var(--ink)]">
                                  #{o.id}
                                </span>
                                <Badge variant={kind === 'original_brand' ? 'new' : 'neutral'}>
                                  {kind === 'original_brand'
                                    ? 'Orisinal Brand'
                                    : kind === 'mixed'
                                      ? 'Campuran'
                                      : 'Custom User'}
                                </Badge>
                              </div>
                              <p className="text-xs text-[var(--mute)] mt-0.5">
                                {o.customer.name} · {o.items.length} item · {ORDER_STATUS_LABEL[o.status]}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-heading font-bold text-sm text-[var(--ink)]">
                                {formatPrice(o.total)}
                              </span>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setSelectedOrderId(o.id);
                                  setResiDraft(o.resi);
                                }}
                              >
                                Detail
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* TAB 2 & 4: PESANAN MASUK / RIWAYAT PESANAN */}
            {(activeTab === 'orders' || activeTab === 'history') && (
              <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div role="group" aria-label="Filter jenis pesanan" className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'original_brand', label: 'Orisinal Brand' },
                        { id: 'custom_print', label: 'Custom User' },
                      ] as { id: OrderTypeFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={orderTypeFilter === f.id}
                        onClick={() => setOrderTypeFilter(f.id)}
                        className={`px-3.5 min-h-[44px] rounded-full text-xs font-medium border transition-colors ${orderTypeFilter === f.id
                          ? 'bg-[var(--ink)] border-[var(--ink)] text-white'
                          : 'bg-[var(--paper)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]'
                          }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <label htmlFor="admin-order-search" className="sr-only">
                      Cari pesanan
                    </label>
                    <Search
                      className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-order-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari ID, nama, WA..."
                      className="w-full h-11 pl-10 pr-4 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--mute)] focus:border-[var(--ink)]"
                    />
                  </div>
                </div>

                {selectedDate && (
                  <div className="mb-4 px-3.5 py-2.5 rounded-[12px] bg-[var(--highlight)]/60 border border-[var(--ink)]/20 flex items-center justify-between text-xs text-[var(--ink)]">
                    <span>Menampilkan pesanan dengan jadwal kirim: <strong>{selectedDate}</strong></span>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(null)}
                      className="font-semibold underline"
                    >
                      Tampilkan semua
                    </button>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[680px]">
                    <thead className="border-b border-[var(--line)] text-xs text-[var(--mute)]">
                      <tr>
                        <th className="py-3 pr-3 font-medium">Order</th>
                        <th className="py-3 px-3 font-medium">Pembeli</th>
                        <th className="py-3 px-3 font-medium">Jenis</th>
                        <th className="py-3 px-3 font-medium">Total</th>
                        <th className="py-3 px-3 font-medium">Status</th>
                        <th className="py-3 pl-3 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)] text-sm">
                      {loading && orders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[var(--mute)]">
                            Memuat pesanan...
                          </td>
                        </tr>
                      ) : filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-[var(--mute)]">
                            Belum ada pesanan yang sesuai filter ini.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((o) => {
                          const kind = getOrderTypeSummary(o);
                          return (
                            <tr key={o.id} className="hover:bg-[var(--paper)]/60">
                              <td className="py-3.5 pr-3">
                                <span className="font-mono font-semibold text-[var(--ink)]">#{o.id}</span>
                                <div className="text-[11px] text-[var(--mute)]">
                                  {o.createdAt.slice(0, 10)}
                                </div>
                              </td>
                              <td className="py-3.5 px-3">
                                <p className="font-medium text-[var(--ink)]">{o.customer.name}</p>
                                <p className="text-xs text-[var(--mute)]">{o.customer.phone}</p>
                              </td>
                              <td className="py-3.5 px-3">
                                <Badge variant={kind === 'original_brand' ? 'new' : 'neutral'}>
                                  {kind === 'original_brand'
                                    ? 'Orisinal Brand'
                                    : kind === 'mixed'
                                      ? 'Campuran'
                                      : 'Custom User'}
                                </Badge>
                              </td>
                              <td className="py-3.5 px-3 font-heading font-bold text-[var(--ink)] whitespace-nowrap">
                                {formatPrice(o.total)}
                              </td>
                              <td className="py-3.5 px-3">
                                <select
                                  aria-label={`Ubah status pesanan ${o.id}`}
                                  value={o.status}
                                  disabled={busyId === o.id}
                                  onChange={(e) =>
                                    handlePatchOrder(o.id, { status: e.target.value as OrderStatus })
                                  }
                                  className="h-10 px-3 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
                                >
                                  {ORDER_STATUS_LIST.map((st) => (
                                    <option key={st} value={st}>
                                      {ORDER_STATUS_LABEL[st]}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-3.5 pl-3 text-right">
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="gap-1.5"
                                  onClick={() => {
                                    setSelectedOrderId(o.id);
                                    setResiDraft(o.resi);
                                    setConfirmDeleteOrderId(null);
                                  }}
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Detail</span>
                                </Button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 3: DESAIN ORISINAL BRAND */}
            {activeTab === 'designs' && (
              <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <div className="relative flex-1 max-w-sm">
                    <label htmlFor="admin-design-search" className="sr-only">
                      Cari desain orisinal
                    </label>
                    <Search
                      className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-design-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama desain orisinal..."
                      className="w-full h-11 pl-10 pr-4 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--mute)] focus:border-[var(--ink)]"
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      setEditingDesign(null);
                      setDesignModalOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Unggah Baru</span>
                  </Button>
                </div>

                {loading && designs.length === 0 ? (
                  <p className="text-sm text-[var(--mute)] py-10 text-center">
                    Memuat katalog desain orisinal...
                  </p>
                ) : filteredDesigns.length === 0 ? (
                  <div className="py-12 px-4 text-center rounded-[16px] bg-[var(--paper)] border border-[var(--line)]">
                    <p className="font-heading font-semibold text-base text-[var(--ink)]">
                      Belum ada Desain Orisinal Brand
                    </p>
                    <p className="text-xs text-[var(--mute)] mt-1 max-w-md mx-auto">
                      Klik tombol &ldquo;Unggah Desain Orisinal&rdquo; untuk mengunggah karya pertama. Desain berstatus Tayang akan langsung muncul di Beranda, Shop, dan Design Studio.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--line)]">
                    {filteredDesigns.map((design) => (
                      <div
                        key={design.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            style={{ backgroundColor: design.accentColor }}
                            className="w-16 h-16 rounded-[14px] border border-[var(--line)] p-1.5 shrink-0 flex items-center justify-center"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={design.imageUrl}
                              alt={design.title}
                              width={56}
                              height={56}
                              className={`w-full h-full object-cover bg-white ${design.shape === 'round' ? 'rounded-full' : 'rounded-[8px]'
                                }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-heading font-semibold text-base text-[var(--ink)] truncate">
                                {design.title}
                              </h3>
                              <Badge variant={design.isPublished ? 'eco' : 'neutral'}>
                                {design.isPublished ? 'Tayang' : 'Draft'}
                              </Badge>
                            </div>
                            <p className="text-xs text-[var(--mute)] mt-0.5 capitalize">
                              {design.category === 'pins' ? 'Button Pin' : 'Stiker'} · {design.sizeLabel} · {design.finish} · Stok {design.stock}
                            </p>
                            <p className="font-heading font-bold text-sm text-[var(--ink)] mt-0.5">
                              {formatPrice(design.price)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant={design.isPublished ? 'secondary' : 'primary'}
                            disabled={busyId === design.id}
                            onClick={() => handleToggleDesignPublish(design)}
                          >
                            {design.isPublished ? 'Sembunyikan' : 'Publikasikan'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Edit ${design.title}`}
                            onClick={() => {
                              setEditingDesign(design);
                              setDesignModalOpen(true);
                            }}
                          >
                            <Edit3 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Hapus ${design.title}`}
                            disabled={busyId === design.id}
                            onClick={() => handleDeleteDesign(design)}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 4B: FRAME PHOTOBOOTH */}
            {activeTab === 'frames' && (
              <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)]">
                      Koleksi Frame PNG Transparan ({frames.length})
                    </h2>
                    <p className="text-xs text-[var(--mute)] mt-0.5">
                      Frame berstatus aktif langsung muncul di halaman /photobooth beserta koordinat slotnya.
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      setEditingFrame(null);
                      setFrameModalOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Unggah Frame PNG
                  </Button>
                </div>

                {frames.length === 0 ? (
                  <div className="rounded-[16px] border border-dashed border-[var(--line)] bg-[var(--paper)] p-10 text-center">
                    <p className="font-heading font-semibold text-base text-[var(--ink)] mb-1">
                      Belum ada frame photobooth diunggah
                    </p>
                    <p className="text-xs text-[var(--mute)] max-w-md mx-auto mb-5">
                      Unggah desain PNG transparan (strip 3 pose, strip 4 pose, grid 2x2, atau twin strip). Sistem akan mendeteksi area foto secara otomatis.
                    </p>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setEditingFrame(null);
                        setFrameModalOpen(true);
                      }}
                    >
                      Unggah Frame Pertama
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {frames.map((frame) => {
                      const layoutSpec = getFrameLayoutSpec(frame.layoutType);
                      const uniquePoses = getUniquePoseCount(frame);
                      return (
                        <div
                          key={frame.id}
                          className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-start gap-3.5">
                            <div
                              style={{
                                backgroundImage:
                                  'repeating-conic-gradient(#E8E4DA 0% 25%, #FBFAF6 0% 50%)',
                                backgroundSize: '10px 10px',
                              }}
                              className="w-20 h-28 rounded-[10px] border border-[var(--line)] flex items-center justify-center p-1 shrink-0 overflow-hidden"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={frame.frameImageUrl}
                                alt={frame.name}
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <Badge variant={frame.isActive ? 'eco' : 'neutral'}>
                                  {frame.isActive ? 'Aktif' : 'Nonaktif'}
                                </Badge>
                                {frame.isTwinStrip && <Badge variant="new">Twin Strip</Badge>}
                              </div>
                              <p className="font-heading font-semibold text-base text-[var(--ink)] truncate">
                                {frame.name}
                              </p>
                              <p className="text-xs text-[var(--mute)] mt-0.5">
                                {layoutSpec.label} · {uniquePoses} pose ({frame.slots.length} slot)
                              </p>
                              <p className="text-[11px] font-mono text-[var(--mute)] mt-1">
                                {frame.canvasWidth} x {frame.canvasHeight} px
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--line)]">
                            <button
                              type="button"
                              disabled={busyId === frame.id}
                              onClick={() => handleToggleFrameActive(frame)}
                              className="min-h-[44px] px-3 rounded-full border border-[var(--line)] bg-[var(--surface)] hover:border-[#141414] text-xs font-semibold text-[var(--ink)]"
                            >
                              {frame.isActive ? 'Sembunyikan' : 'Aktifkan'}
                            </button>

                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="secondary"
                                aria-label={`Edit frame ${frame.name}`}
                                onClick={() => {
                                  setEditingFrame(frame);
                                  setFrameModalOpen(true);
                                }}
                              >
                                <Edit3 className="w-4 h-4" aria-hidden="true" />
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                aria-label={`Hapus frame ${frame.name}`}
                                disabled={busyId === frame.id}
                                onClick={() => handleDeleteFrame(frame)}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 5: STOK & BAHAN */}
            {activeTab === 'stock' && (
              <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-5 sm:p-6">
                <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)] mb-4">
                  Kontrol Stok Desain Orisinal
                </h2>
                {designs.length === 0 ? (
                  <p className="text-sm text-[var(--mute)] py-8 text-center">
                    Belum ada produk orisinal untuk dikelola stoknya.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--line)]">
                    {designs.map((design) => (
                      <div
                        key={design.id}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={design.imageUrl}
                            alt={design.title}
                            width={44}
                            height={44}
                            className="w-11 h-11 rounded-[10px] object-cover border border-[var(--line)] bg-white"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-[var(--ink)] truncate">
                              {design.title}
                            </p>
                            <p className="text-xs text-[var(--mute)]">
                              {design.stock <= 5 ? 'Stok menipis' : 'Stok aman'} · {design.sizeLabel}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Kurangi stok ${design.title}`}
                            disabled={busyId === design.id || design.stock <= 0}
                            onClick={() => handleUpdateStock(design, design.stock - 1)}
                            className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-40"
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-[42px] text-center font-heading font-bold text-base text-[var(--ink)]">
                            {design.stock}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah stok ${design.title}`}
                            disabled={busyId === design.id}
                            onClick={() => handleUpdateStock(design, design.stock + 1)}
                            className="w-11 h-11 rounded-full border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center text-[var(--ink)] hover:border-[var(--ink)] disabled:opacity-40"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 6: PENGATURAN */}
            {activeTab === 'settings' && (
              <div className="flex flex-col gap-6">
                <QrisSettingsPanel />

                <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[20px] p-6 flex flex-col gap-4">
                  <h2 className="font-heading font-semibold text-lg tracking-[-0.03em] text-[var(--ink)]">
                    Integrasi Supabase
                  </h2>
                  <dl className="divide-y divide-[var(--line)] text-sm">
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">Admin Login</dt>
                      <dd className="font-medium text-[var(--ink)]">{adminEmail ?? 'Terautentikasi'}</dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">Storage Bucket Orisinal &amp; QRIS</dt>
                      <dd className="font-mono text-xs text-[var(--ink)]">brand-designs</dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">Storage Bucket Custom User</dt>
                      <dd className="font-mono text-xs text-[var(--ink)]">custom-uploads</dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">Storage Bucket Frame Photobooth</dt>
                      <dd className="font-mono text-xs text-[var(--ink)]">photobooth-frames</dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">QRIS Bawaan Lokal</dt>
                      <dd className="font-mono text-xs text-[var(--ink)]">public/qris/qris-default.jpg</dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[var(--mute)]">Skema SQL</dt>
                      <dd className="font-mono text-xs text-[var(--ink)]">supabase/schema.sql</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button variant="secondary" size="sm" className="gap-2" onClick={() => loadAllData()}>
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>Muat Ulang Data</span>
                    </Button>
                    <Button variant="secondary" size="sm" className="gap-2" onClick={handleExportCsv}>
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Unduh Backup CSV</span>
                    </Button>
                  </div>
                </section>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (~35%): Kalender Jadwal + Donut Proporsi */}
          <div className="flex flex-col gap-6">
            <ProductionCalendar
              orders={orders}
              selectedDate={selectedDate}
              onSelectDate={(iso) => {
                setSelectedDate(iso);
                if (iso && activeTab === 'overview') {
                  setActiveTab('orders');
                }
              }}
            />

            <OrderProportionDonut
              originalUnits={metrics.originalUnitsSold}
              customUnits={metrics.customUnitsSold}
            />
          </div>
        </div>
      </main>

      {/* Modal Upload & Edit Desain Orisinal */}
      <OriginalDesignModal
        key={editingDesign ? editingDesign.id : designModalOpen ? 'new' : 'closed'}
        open={designModalOpen}
        editing={editingDesign}
        onClose={() => {
          setDesignModalOpen(false);
          setEditingDesign(null);
        }}
        onSaved={(saved, isEdit) => {
          setDesigns((prev) =>
            isEdit ? prev.map((d) => (d.id === saved.id ? saved : d)) : [saved, ...prev]
          );
          showToast(
            isEdit
              ? `${saved.title} berhasil diperbarui`
              : `${saved.title} berhasil diunggah ke Supabase`
          );
        }}
      />

      {/* Modal Upload & Edit Frame Photobooth PNG */}
      <PhotoboothFrameModal
        key={editingFrame ? editingFrame.id : frameModalOpen ? 'new-frame' : 'closed-frame'}
        open={frameModalOpen}
        editing={editingFrame}
        onClose={() => {
          setFrameModalOpen(false);
          setEditingFrame(null);
        }}
        onSaved={(saved, isEdit) => {
          setFrames((prev) =>
            isEdit ? prev.map((f) => (f.id === saved.id ? saved : f)) : [saved, ...prev]
          );
          showToast(
            isEdit
              ? `Frame ${saved.name} berhasil diperbarui`
              : `Frame ${saved.name} aktif di Photobooth`
          );
        }}
      />

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setSelectedOrderId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail pesanan ${selectedOrder.id}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[20px] bg-[var(--surface)] border border-[var(--line)] p-6 md:p-7"
          >
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-[var(--line)]">
              <div>
                <p className="text-xs font-medium text-[var(--mute)]">Detail Pesanan</p>
                <h2 className="font-heading font-bold text-2xl font-mono text-[var(--ink)]">
                  #{selectedOrder.id}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup detail pesanan"
                onClick={() => setSelectedOrderId(null)}
                className="w-11 h-11 rounded-full border border-[var(--line)] flex items-center justify-center text-[var(--ink)]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-[14px] bg-[var(--paper)] border border-[var(--line)] p-4 mb-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-[var(--ink)]">{selectedOrder.customer.name}</p>
                  <p className="text-xs text-[var(--mute)]">
                    {selectedOrder.customer.phone}
                    {selectedOrder.customer.email ? ` · ${selectedOrder.customer.email}` : ''}
                  </p>
                </div>
                <a
                  href={`https://wa.me/${toWaNumber(selectedOrder.customer.phone)}?text=${encodeURIComponent(
                    `Halo Kak ${selectedOrder.customer.name}, kami dari Paper and Peach terkait pesanan #${selectedOrder.id}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="secondary" className="gap-1.5">
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Chat WA</span>
                  </Button>
                </a>
              </div>
              <p className="text-xs text-[var(--ink)] mt-2.5 leading-relaxed">
                {selectedOrder.customer.address}, {selectedOrder.customer.city},{' '}
                {selectedOrder.customer.province} {selectedOrder.customer.postalCode}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="modal-order-status" className="text-xs font-medium text-[var(--ink)]">
                  Status Pesanan
                </label>
                <select
                  id="modal-order-status"
                  value={selectedOrder.status}
                  onChange={(e) =>
                    handlePatchOrder(selectedOrder.id, { status: e.target.value as OrderStatus })
                  }
                  className="h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-sm text-[var(--ink)]"
                >
                  {ORDER_STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_LABEL[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="modal-order-resi" className="text-xs font-medium text-[var(--ink)]">
                  Nomor Resi / AWB
                </label>
                <div className="flex gap-2">
                  <input
                    id="modal-order-resi"
                    type="text"
                    value={resiDraft}
                    onChange={(e) => setResiDraft(e.target.value)}
                    placeholder="Masukkan resi..."
                    className="flex-1 min-w-0 h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-sm font-mono text-[var(--ink)]"
                  />
                  <Button
                    size="sm"
                    variant="primary"
                    aria-label="Simpan resi"
                    onClick={() =>
                      handlePatchOrder(selectedOrder.id, {
                        resi: resiDraft.trim(),
                        status: resiDraft.trim() ? 'shipped' : selectedOrder.status,
                      })
                    }
                  >
                    <Truck className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 mb-5">
              {selectedOrder.items.map((item, idx) => (
                <div
                  key={item.id ?? idx}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.designFileUrl ?? item.thumbnail}
                    alt={item.productName}
                    width={56}
                    height={56}
                    className="w-14 h-14 rounded-[10px] object-contain bg-white border border-[var(--line)] p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm text-[var(--ink)] truncate">
                        {item.productName}
                      </p>
                      <Badge variant={item.itemType === 'original_brand' ? 'new' : 'neutral'}>
                        {item.itemType === 'original_brand' ? 'Orisinal' : 'Custom'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--mute)] capitalize">
                      {item.size} · {item.shape} · {item.finish} · {item.quantity}x ({formatPrice(item.pricePerUnit)})
                    </p>
                  </div>
                  {item.designFileUrl && (() => {
                    const filename = buildDownloadFilename(
                      `${selectedOrder.id}-${item.productName}`,
                      item.designFileUrl
                    );
                    const downloadHref = buildDesignDownloadUrl(item.designFileUrl, filename);
                    return (
                      <a
                        href={downloadHref}
                        download={filename}
                        onClick={(e) => {
                          e.preventDefault();
                          void downloadDesignImage(item.designFileUrl!, filename);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full text-xs font-medium bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)] shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Unduh</span>
                      </a>
                    );
                  })()}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between text-sm mb-5">
              <span className="text-[var(--mute)]">
                {PAYMENT_METHODS.find((m) => m.id === selectedOrder.paymentMethod)?.label ??
                  selectedOrder.paymentMethod}{' '}
                · {selectedOrder.shippingName}
              </span>
              <span className="font-heading font-bold text-xl text-[var(--ink)]">
                {formatPrice(selectedOrder.total)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              {confirmDeleteOrderId === selectedOrder.id ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDeleteOrder(selectedOrder.id)}
                  >
                    Ya, Hapus
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setConfirmDeleteOrderId(null)}>
                    Batal
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOrderId(selectedOrder.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Hapus Pesanan</span>
                </button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSelectedOrderId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
