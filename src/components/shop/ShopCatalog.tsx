'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ShoppingBag, Paintbrush } from 'lucide-react';
import { mockProducts } from '@/lib/data';
import { formatPrice } from '@/lib/pricing';
import { useCartStore } from '@/store/useCartStore';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import { ShopSizeGuideBanner } from '@/components/shop/ShopSizeGuideBanner';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { OriginalDesign } from '@/types/originalDesign';

type ShopFilter = 'all' | 'original' | 'pins' | 'stickers';
type SortKey = 'newest' | 'price-low' | 'price-high';

function createCartItemId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `orig-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ShopCatalog() {
  const addItem = useCartStore((s) => s.addItem);

  const [originals, setOriginals] = useState<OriginalDesign[]>([]);
  const [loadingOriginals, setLoadingOriginals] = useState(true);
  const [originalsError, setOriginalsError] = useState('');

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/original-designs?published=1', { cache: 'no-store' });
        const data = (await res.json()) as {
          designs?: OriginalDesign[];
          error?: string;
          schemaMissing?: boolean;
        };
        if (!active) return;
        if (data.schemaMissing) {
          setOriginals([]);
          setOriginalsError('');
        } else if (!res.ok) {
          setOriginalsError(data.error ?? 'Gagal memuat katalog desain orisinal.');
        } else {
          setOriginals(data.designs ?? []);
          setOriginalsError('');
        }
      } catch {
        if (active) setOriginalsError('Tidak dapat terhubung ke katalog desain orisinal.');
      } finally {
        if (active) setLoadingOriginals(false);
      }
    };
    void load();

    let cleanup: (() => void) | null = null;
    if (getSupabaseEnv().isConfigured) {
      try {
        const supabase = createBrowserSupabaseClient();
        const channel = supabase
          .channel('shop-original-designs')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'original_designs' },
            () => {
              void load();
            }
          )
          .subscribe();
        cleanup = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        // Realtime opsional
      }
    }

    return () => {
      active = false;
      cleanup?.();
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const q = query.trim().toLowerCase();

  const filteredOriginals = useMemo(() => {
    const list = originals.filter((d) => {
      if (filter === 'pins' && d.category !== 'pins') return false;
      if (filter === 'stickers' && d.category !== 'stickers') return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.sizeLabel.toLowerCase().includes(q) ||
        d.finish.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [originals, filter, q, sortBy]);

  const filteredCustom = useMemo(() => {
    if (filter === 'original') return [];
    const list = mockProducts.filter((p) => {
      if (filter === 'pins' && p.category !== 'pins') return false;
      if (filter === 'stickers' && p.category !== 'stickers') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sizes.some((s) => s.toLowerCase().includes(q)) ||
        p.finishes.some((f) => f.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price-low') return a.startingPrice - b.startingPrice;
      if (sortBy === 'price-high') return b.startingPrice - a.startingPrice;
      return 0;
    });
  }, [filter, q, sortBy]);

  const handleAddOriginal = (design: OriginalDesign) => {
    if (design.stock <= 0) return;
    addItem({
      id: createCartItemId(),
      itemType: 'original_brand',
      originalDesignId: design.id,
      productId: design.category === 'stickers' ? 'sticker-diecut' : 'pin-custom',
      productName: design.title,
      category: design.category,
      shape: design.shape,
      size: design.sizeLabel,
      finish: design.finish,
      quantity: 1,
      pricePerUnit: design.price,
      designImageUrl: design.imageUrl,
    });
    setNotice(`${design.title} ditambahkan ke keranjang`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[var(--ink)] text-white text-xs font-medium shadow-[var(--shadow-card-hover)]"
        >
          {notice}
        </div>
      )}

      {/* Editorial Header */}
      <div className="mb-10 pb-8 border-b border-[var(--line)] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading font-semibold text-4xl md:text-5xl tracking-[-0.04em] text-[var(--ink)]">
            Katalog Produk
          </h1>
          <p className="text-sm sm:text-base text-[var(--mute)] mt-2 max-w-2xl leading-relaxed">
            Pilih karya siap cetak dari koleksi Desain Orisinal Brand, atau unggah karyamu sendiri melalui jalur Custom Print.
          </p>
        </div>
        <Link href="/studio">
          <Button variant="primary" className="gap-2">
            <Paintbrush className="w-4 h-4" aria-hidden="true" />
            <span>Buat Custom Print</span>
          </Button>
        </Link>
      </div>

      <ShopSizeGuideBanner />

      {/* Working Search, Filter & Sort Controls */}
      <div className="flex flex-col lg:flex-row gap-3 justify-between items-stretch lg:items-center bg-[var(--surface)] p-3.5 rounded-[18px] border border-[var(--line)] mb-10">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="shop-search" className="sr-only">
            Cari produk di katalog
          </label>
          <Search
            className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="shop-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari desain orisinal, pin, stiker..."
            className="w-full h-11 pl-10 pr-4 rounded-full bg-[var(--paper)] border border-[var(--line)] text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:border-[var(--ink)] transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter kategori" className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'original', label: `Orisinal Brand (${originals.length})` },
                { id: 'pins', label: 'Button Pin' },
                { id: 'stickers', label: 'Stiker' },
              ] as { id: ShopFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 min-h-[44px] rounded-full text-xs font-medium border transition-colors ${
                  filter === tab.id
                    ? 'bg-[var(--ink)] border-[var(--ink)] text-white'
                    : 'bg-[var(--paper)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <label htmlFor="shop-sort" className="text-xs font-medium text-[var(--mute)]">
              Urutkan:
            </label>
            <select
              id="shop-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-11 px-3.5 rounded-full bg-[var(--paper)] border border-[var(--line)] text-xs font-medium text-[var(--ink)]"
            >
              <option value="newest">Terbaru</option>
              <option value="price-low">Harga Terendah</option>
              <option value="price-high">Harga Tertinggi</option>
            </select>
          </div>
        </div>
      </div>

      {/* SECTION 1: DESAIN ORISINAL BRAND (Live dari Supabase) */}
      <section className="mb-14">
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <div>
            <h2 className="font-heading font-semibold text-2xl tracking-[-0.03em] text-[var(--ink)]">
              Desain Orisinal Brand
            </h2>
            <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
              Karya eksklusif Paper and Peach yang langsung dipublikasikan dari panel admin.
            </p>
          </div>
          <span className="text-xs font-medium text-[var(--mute)]">
            {filteredOriginals.length} karya tayang
          </span>
        </div>

        {loadingOriginals ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-10 text-center text-sm text-[var(--mute)]">
            Memuat katalog desain orisinal...
          </div>
        ) : originalsError ? (
          <div
            role="alert"
            className="bg-[#F3DCDC] border border-[#B91C1C]/35 rounded-[16px] p-5 text-sm text-[var(--ink)]"
          >
            {originalsError}
          </div>
        ) : filteredOriginals.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[18px] p-10 text-center">
            <p className="font-heading font-semibold text-base text-[var(--ink)]">
              Belum ada desain orisinal yang tayang
            </p>
            <p className="text-sm text-[var(--mute)] mt-1">
              Admin dapat mengunggah dan memublikasikan karya eksklusif melalui Dashboard Admin, atau kamu bisa langsung membuat Custom Print di bawah.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredOriginals.map((design) => (
              <article
                key={design.id}
                className="surface-card surface-card-interactive flex flex-col overflow-hidden"
              >
                <div
                  style={{ backgroundColor: design.accentColor }}
                  className="relative aspect-square w-full p-6 flex items-center justify-center border-b border-[var(--line)]"
                >
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge variant="new">Orisinal</Badge>
                    {design.stock <= 0 && <Badge variant="neutral">Habis</Badge>}
                  </div>
                  <div
                    className={`w-4/5 h-4/5 bg-white p-1.5 shadow-[var(--shadow-sticker)] overflow-hidden ${
                      design.shape === 'round' ? 'rounded-full' : 'rounded-[16px]'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={design.imageUrl}
                      alt={design.title}
                      width={280}
                      height={280}
                      className={`w-full h-full object-cover ${
                        design.shape === 'round' ? 'rounded-full' : 'rounded-[12px]'
                      }`}
                    />
                  </div>
                </div>

                <div className="p-5 flex flex-col flex-grow">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-heading font-semibold text-lg text-[var(--ink)] leading-snug">
                      {design.title}
                    </h3>
                    <span className="font-heading font-bold text-base text-[var(--ink)] whitespace-nowrap">
                      {formatPrice(design.price)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--mute)] mt-1 capitalize">
                    {design.category === 'pins' ? 'Button Pin' : 'Stiker'} · {design.sizeLabel} · {design.finish} · Stok {design.stock}
                  </p>
                  {design.description && (
                    <p className="text-xs text-[var(--mute)] mt-2.5 line-clamp-2 leading-relaxed">
                      {design.description}
                    </p>
                  )}

                  <div className="mt-auto pt-4 flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 gap-1.5"
                      disabled={design.stock <= 0}
                      onClick={() => handleAddOriginal(design)}
                    >
                      <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                      <span>{design.stock > 0 ? 'Keranjang' : 'Stok Habis'}</span>
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: JALUR CUSTOM PRINT */}
      {filteredCustom.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="font-heading font-semibold text-2xl tracking-[-0.03em] text-[var(--ink)]">
                Custom Print (Desain Sendiri)
              </h2>
              <p className="text-xs sm:text-sm text-[var(--mute)] mt-1">
                Unggah gambarmu atau gunakan Online Photobooth, lalu atur langsung di Design Studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCustom.map((product) => (
              <article
                key={product.id}
                className="surface-card surface-card-interactive p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Badge variant="neutral">Custom Print</Badge>
                    {product.isBestSeller && <Badge variant="best-seller">Populer</Badge>}
                    {product.isNew && <Badge variant="new">Baru</Badge>}
                  </div>
                  <h3 className="font-heading font-semibold text-xl text-[var(--ink)]">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[var(--mute)] mt-1.5">
                    Ukuran: {product.sizes.join(', ')} · Laminasi: {product.finishes.join(', ')}
                  </p>
                  <div className="mt-4 pt-3 border-t border-[var(--line)] flex flex-col gap-1 text-xs">
                    {product.pricingTiers.map((t) => (
                      <div key={t.minQty} className="flex justify-between">
                        <span className="text-[var(--mute)]">
                          {t.maxQty ? `${t.minQty}-${t.maxQty} pcs` : `${t.minQty}+ pcs`}
                        </span>
                        <span className="font-semibold text-[var(--ink)]">
                          {formatPrice(t.pricePerUnit)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link href={`/studio?product=${product.id}`} className="w-full">
                  <Button variant="secondary" className="w-full">
                    Desain di Studio
                  </Button>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
