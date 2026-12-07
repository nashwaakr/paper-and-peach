'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import {
  HOME_CATALOG,
  HOME_CATEGORIES,
  originalDesignToHomeItem,
  renderSpecimenPng,
  type HomeCatalogItem,
  type HomeCategoryId,
} from '@/lib/homeCatalog';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import type { OriginalDesign } from '@/types/originalDesign';
import { useCartStore } from '@/store/useCartStore';
import { Merch3DCard } from '@/components/home/Merch3DCard';
import { HeroTopBar } from '@/components/home/HeroTopBar';
import { FocusDetailPanel } from '@/components/home/FocusDetailPanel';
import {
  buildSuperellipseLUT,
  computeFocusTarget,
  computeGridTarget,
  computeOrbitTarget,
  createInitialSpringState,
  getViewportMetrics,
  stepSpringState,
  type OrbitPoint,
  type SpringState,
  type SpringTarget,
  type ViewportMetrics,
} from '@/components/home/orbitPhysics';

type ViewMode = 'orbit' | 'grid';

interface FlyGhost {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  bg: string;
  ink: string;
  label: string;
  launched: boolean;
}

interface DragSession {
  kind: 'card' | 'stage';
  itemId?: string;
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  vx: number;
  vy: number;
  moved: boolean;
  cardStartX: number;
  cardStartY: number;
}

const DEFAULT_METRICS: ViewportMetrics = {
  width: 1280,
  height: 760,
  isMobile: false,
  cardW: 144,
  cardH: 184,
};

export function EditorialHome() {
  const addItem = useCartStore((s) => s.addItem);

  const [originalItems, setOriginalItems] = useState<HomeCatalogItem[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('orbit');
  const [category, setCategory] = useState<HomeCategoryId>('all');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [isCoverOpen, setIsCoverOpen] = useState<boolean>(false);
  const [orderIds, setOrderIds] = useState<string[]>(() => HOME_CATALOG.map((i) => i.id));
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [miniIndex, setMiniIndex] = useState<number>(0);
  const [metrics, setMetrics] = useState<ViewportMetrics>(DEFAULT_METRICS);

  const allCatalogItems = useMemo(
    () => [...originalItems, ...HOME_CATALOG],
    [originalItems]
  );

  // Sinkronisasi Desain Orisinal Brand dari Supabase (fetch awal + Supabase Realtime)
  useEffect(() => {
    let active = true;
    const loadOriginals = async () => {
      try {
        const res = await fetch('/api/original-designs?published=1', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { designs?: OriginalDesign[] };
        if (!active || !Array.isArray(data.designs)) return;
        const mapped = data.designs.map(originalDesignToHomeItem);
        setOriginalItems(mapped);
        setOrderIds((prev) => {
          const validIds = new Set([...mapped, ...HOME_CATALOG].map((i) => i.id));
          const kept = prev.filter((id) => validIds.has(id));
          const added = mapped.map((m) => m.id).filter((id) => !kept.includes(id));
          return [...added, ...kept];
        });
      } catch {
        // Biarkan katalog dasar tetap tampil jika Supabase belum diinisialisasi.
      }
    };
    void loadOriginals();

    let cleanupRealtime: (() => void) | null = null;
    if (getSupabaseEnv().isConfigured) {
      try {
        const supabase = createBrowserSupabaseClient();
        const channel = supabase
          .channel('home-original-designs')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'original_designs' },
            () => {
              void loadOriginals();
            }
          )
          .subscribe();
        cleanupRealtime = () => {
          void supabase.removeChannel(channel);
        };
      } catch {
        // Abaikan jika Realtime tidak tersedia.
      }
    }

    return () => {
      active = false;
      cleanupRealtime?.();
    };
  }, []);

  const [hoveredItem, setHoveredItem] = useState<HomeCatalogItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [flyGhost, setFlyGhost] = useState<FlyGhost | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cartAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const miniBookRef = useRef<HTMLSpanElement | null>(null);

  const cardElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const flipElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const foilElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const shadowElsRef = useRef<Record<string, HTMLDivElement | null>>({});

  // Refs untuk loop 60fps tanpa memicu re-render React
  const modeRef = useRef<ViewMode>(viewMode);
  const categoryRef = useRef<HomeCategoryId>(category);
  const focusedIdRef = useRef<string | null>(focusedId);
  const coverOpenRef = useRef<boolean>(isCoverOpen);
  const orderIdsRef = useRef<string[]>(orderIds);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const metricsRef = useRef<ViewportMetrics>(metrics);
  const hoveredIdRef = useRef<string | null>(null);
  const reducedMotionRef = useRef<boolean>(false);

  const orbitAngleRef = useRef<number>(0);
  const orbitVelRef = useRef<number>(0);
  const miniAngleRef = useRef<number>(-16);
  const gridScrollRef = useRef<number>(0);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const dragRef = useRef<DragSession | null>(null);
  const lutRef = useRef<OrbitPoint[]>(buildSuperellipseLUT(540, 300, 2.6, 360));
  const springsRef = useRef<Record<string, SpringState>>({});

  const catalogRef = useRef<HomeCatalogItem[]>(allCatalogItems);
  useEffect(() => {
    catalogRef.current = allCatalogItems;
  }, [allCatalogItems]);

  const seedTilts = useMemo(() => {
    const map: Record<string, number> = {};
    allCatalogItems.forEach((item, idx) => {
      map[item.id] = idx % 2 === 0 ? -4 + (idx % 3) : 4 - (idx % 3);
    });
    return map;
  }, [allCatalogItems]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    modeRef.current = viewMode;
    gridScrollRef.current = 0;
  }, [viewMode]);

  useEffect(() => {
    categoryRef.current = category;
    gridScrollRef.current = 0;
  }, [category]);

  useEffect(() => {
    focusedIdRef.current = focusedId;
  }, [focusedId]);

  useEffect(() => {
    coverOpenRef.current = isCoverOpen;
  }, [isCoverOpen]);

  useEffect(() => {
    orderIdsRef.current = orderIds;
  }, [orderIds]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      reducedMotionRef.current = mq.matches;
      if (mq.matches) {
        setAutoRotate(false);
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const next = getViewportMetrics(w, h);
      metricsRef.current = next;
      setMetrics(next);

      const rx = next.isMobile
        ? Math.max(w * 0.44, 150)
        : Math.min(w * 0.445, 640);
      const ry = next.isMobile
        ? Math.max(h * 0.38, 215)
        : Math.min(h * 0.4, 345);
      lutRef.current = buildSuperellipseLUT(rx, ry, 2.6, 360);
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!autoRotate) return;
    const id = setInterval(() => {
      setMiniIndex((prev) => (prev + 1) % Math.max(allCatalogItems.length, 1));
    }, 3000);
    return () => clearInterval(id);
  }, [autoRotate, allCatalogItems.length]);

  const orderedItems = useMemo(() => {
    const byId = new Map(allCatalogItems.map((i) => [i.id, i]));
    return orderIds.map((id) => byId.get(id)!).filter(Boolean);
  }, [orderIds, allCatalogItems]);

  const categoryCounts = useMemo(
    () => ({
      all: allCatalogItems.length,
      original: allCatalogItems.filter((i) => i.itemType === 'original_brand').length,
      pins: allCatalogItems.filter((i) => i.category === 'pins').length,
      stickers: allCatalogItems.filter((i) => i.category === 'stickers').length,
      photobooth: allCatalogItems.filter((i) => i.category === 'photobooth').length,
    }),
    [allCatalogItems]
  );

  const openFocus = useCallback((id: string) => {
    setFocusedId(id);
    setIsCoverOpen(false);
    setHoveredItem(null);
    hoveredIdRef.current = null;
  }, []);

  const closeFocus = useCallback(() => {
    setFocusedId(null);
    setIsCoverOpen(false);
  }, []);

  const stepFocus = useCallback(
    (delta: number) => {
      if (!focusedId) return;
      const list =
        category === 'all'
          ? orderedItems
          : category === 'original'
            ? orderedItems.filter((i) => i.itemType === 'original_brand')
            : orderedItems.filter((i) => i.category === category);
      if (list.length === 0) return;
      const curIdx = list.findIndex((i) => i.id === focusedId);
      const nextIdx = ((curIdx === -1 ? 0 : curIdx) + delta + list.length) % list.length;
      setFocusedId(list[nextIdx].id);
      setIsCoverOpen(false);
    },
    [focusedId, category, orderedItems]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (!focusedId) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFocus();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFocus(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFocus(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusedId, closeFocus, stepFocus]);

  const handleShuffleOrbit = useCallback(() => {
    setOrderIds((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    orbitVelRef.current += 0.16;
    setMiniIndex((prev) => (prev + 1) % HOME_CATALOG.length);
    showToast('Urutan orbit diacak ulang');
  }, [showToast]);

  const handleQuickAddCart = useCallback(
    (item: HomeCatalogItem, buttonEl: HTMLButtonElement | null) => {
      if (!item.canQuickAdd || !item.productId) return;

      const designPng = item.customImageUrl || renderSpecimenPng(item);
      addItem({
        id:
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        itemType: item.itemType ?? 'custom_print',
        originalDesignId: item.originalDesignId,
        productId: item.productId,
        productName: item.title,
        category: item.category,
        shape: item.shape,
        size: item.sizeLabel,
        finish: item.finish,
        quantity: 1,
        pricePerUnit: item.pricePerUnit,
        designImageUrl: designPng,
      });

      const targetRect = cartAnchorRef.current?.getBoundingClientRect();
      const sourceRect = buttonEl?.getBoundingClientRect();
      if (targetRect && sourceRect && !reducedMotionRef.current) {
        const ghostId = Date.now();
        setFlyGhost({
          id: ghostId,
          startX: sourceRect.left + sourceRect.width / 2,
          startY: sourceRect.top + sourceRect.height / 2,
          endX: targetRect.left + targetRect.width / 2,
          endY: targetRect.top + targetRect.height / 2,
          bg: item.coverBg,
          ink: item.coverInk,
          label: item.sizeLabel,
          launched: false,
        });
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setFlyGhost((cur) => (cur && cur.id === ghostId ? { ...cur, launched: true } : cur));
          });
        });
        setTimeout(() => {
          setFlyGhost((cur) => (cur && cur.id === ghostId ? null : cur));
        }, 620);
      }

      showToast(`${item.shortTitle} ditambahkan ke keranjang`);
    },
    [addItem, showToast]
  );

  // Main 60fps Spring Physics & Transform Loop (4 substeps/frame)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const ensureSprings = () => {
      const m = metricsRef.current;
      const ids = orderIdsRef.current;
      ids.forEach((id, idx) => {
        if (!springsRef.current[id]) {
          const target = computeOrbitTarget(
            lutRef.current,
            idx,
            ids.length,
            orbitAngleRef.current,
            m,
            seedTilts[id] ?? 0
          );
          springsRef.current[id] = createInitialSpringState({
            ...target,
            scale: 0.72,
            opacity: 0,
            z: -120,
          });
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ensureSprings();

      const m = metricsRef.current;
      const mode = modeRef.current;
      const activeCat = categoryRef.current;
      const focusId = focusedIdRef.current;
      const coverOpen = coverOpenRef.current;
      const ids = orderIdsRef.current;
      const drag = dragRef.current;
      const mouse = mouseRef.current;
      const hoveredId = hoveredIdRef.current;

      // Rotasi lembut objek 3D mini di tengah judul
      if (miniBookRef.current) {
        if (autoRotateRef.current && !reducedMotionRef.current) {
          miniAngleRef.current = (miniAngleRef.current + 28 * dt) % 360;
        }
        const swayY = Math.sin((miniAngleRef.current * Math.PI) / 180) * 26;
        const swayX = Math.cos((miniAngleRef.current * Math.PI) / 180) * 7;
        miniBookRef.current.style.transform = `rotateX(${swayX.toFixed(1)}deg) rotateY(${swayY.toFixed(1)}deg)`;
      }

      // Auto-orbit & wheel/drag inertia
      if (!focusId && mode === 'orbit') {
        if (autoRotateRef.current && !drag && !hoveredId && !reducedMotionRef.current) {
          orbitAngleRef.current += 0.0085 * dt;
        }
        orbitAngleRef.current += orbitVelRef.current * dt;
        orbitVelRef.current *= Math.pow(0.06, dt);
        if (Math.abs(orbitVelRef.current) < 0.0001) orbitVelRef.current = 0;
      }

      const byId = new Map(catalogRef.current.map((it) => [it.id, it]));
      const matchesActiveCat = (it?: HomeCatalogItem) => {
        if (!it) return false;
        if (activeCat === 'all') return true;
        if (activeCat === 'original') return it.itemType === 'original_brand';
        return it.category === activeCat;
      };
      const visibleGridIds = ids.filter((id) => matchesActiveCat(byId.get(id)));
      const visibleGridIndex = new Map(visibleGridIds.map((id, i) => [id, i]));

      const parallaxX = !focusId && mouse.active && !m.isMobile ? (mouse.x / (m.width * 0.5)) * 16 : 0;
      const parallaxY = !focusId && mouse.active && !m.isMobile ? (mouse.y / (m.height * 0.5)) * 11 : 0;

      ids.forEach((id, idx) => {
        const item = byId.get(id);
        const state = springsRef.current[id];
        if (!item || !state) return;

        const matchesCategory = matchesActiveCat(item);
        const orbitTarget = computeOrbitTarget(
          lutRef.current,
          idx,
          ids.length,
          orbitAngleRef.current,
          m,
          seedTilts[id] ?? 0
        );

        let target: SpringTarget;
        let springCfg = { stiffness: 150, damping: 19 };

        if (focusId) {
          target = computeFocusTarget(id === focusId, coverOpen, orbitTarget, m);
          springCfg = { stiffness: 135, damping: 18 };
        } else if (mode === 'grid') {
          const vIdx = visibleGridIndex.get(id);
          if (vIdx !== undefined) {
            target = computeGridTarget(vIdx, visibleGridIds.length, m, gridScrollRef.current);
          } else {
            target = {
              ...orbitTarget,
              scale: 0.5,
              opacity: 0,
              z: -140,
            };
          }
          springCfg = { stiffness: 145, damping: 20 };
        } else {
          target = {
            ...orbitTarget,
            x: orbitTarget.x - parallaxX,
            y: orbitTarget.y - parallaxY,
            opacity: matchesCategory ? 1 : 0.2,
            scale: matchesCategory ? orbitTarget.scale : orbitTarget.scale * 0.86,
          };

          if (mouse.active && !m.isMobile && hoveredId !== id && drag?.itemId !== id) {
            const dx = target.x - mouse.x;
            const dy = target.y - mouse.y;
            const dist = Math.hypot(dx, dy);
            const repelRadius = 180;
            if (dist > 1 && dist < repelRadius) {
              const force = (1 - dist / repelRadius) * 26;
              target.x += (dx / dist) * force;
              target.y += (dy / dist) * force;
            }
          }
        }

        if (!focusId && hoveredId === id && drag?.itemId !== id && matchesCategory) {
          target.z += 66;
          target.scale *= 1.09;
          target.rx = 4;
          target.ry = -14;
          target.rz *= 0.2;
          target.open = 0;
          springCfg = { stiffness: 210, damping: 21 };
        }

        if (drag?.kind === 'card' && drag.itemId === id) {
          const dx = drag.lastX - drag.startX;
          const dy = drag.lastY - drag.startY;
          target = {
            x: drag.cardStartX + dx,
            y: drag.cardStartY + dy,
            z: 115,
            rx: Math.max(-18, Math.min(18, -drag.vy * 0.014)),
            ry: Math.max(-22, Math.min(22, drag.vx * 0.014)),
            rz: Math.max(-14, Math.min(14, drag.vx * 0.008)),
            scale: 1.1,
            opacity: 1,
            open: 0,
          };
          springCfg = { stiffness: 320, damping: 26 };
        }

        stepSpringState(state, target, dt, springCfg, 4);

        const cardEl = cardElsRef.current[id];
        if (cardEl) {
          cardEl.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, ${state.z.toFixed(2)}px) rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(2)}deg) rotateZ(${state.rz.toFixed(2)}deg) scale(${state.scale.toFixed(3)})`;
          cardEl.style.opacity = state.opacity.toFixed(3);
          cardEl.style.pointerEvents = state.opacity < 0.15 ? 'none' : 'auto';
          cardEl.style.zIndex =
            id === focusId
              ? '25'
              : drag?.itemId === id
                ? '24'
                : hoveredId === id
                  ? '22'
                  : '10';
        }

        const flipEl = flipElsRef.current[id];
        if (flipEl) {
          flipEl.style.transform = `rotateY(${state.open.toFixed(2)}deg)`;
        }

        // Pergeseran spektrum cahaya holografik mengikuti sudut miring 3D & posisi orbit
        const foilEl = foilElsRef.current[id];
        if (foilEl) {
          const shiftX = (50 + state.ry * 2.2 + Math.sin(orbitAngleRef.current * 6 + idx) * 28).toFixed(1);
          const shiftY = (50 + state.rx * 2.4 + Math.cos(orbitAngleRef.current * 5 + idx) * 24).toFixed(1);
          foilEl.style.backgroundPosition = `${shiftX}% ${shiftY}%`;
        }

        const shadowEl = shadowElsRef.current[id];
        if (shadowEl) {
          const liftFactor = Math.max(0, Math.min(1, (state.z + 40) / 220));
          const shadowScale = 1 + liftFactor * 0.25;
          const shadowOpacity = Math.max(0.22, 0.85 - liftFactor * 0.35);
          shadowEl.style.transform = `translate3d(${(state.ry * -0.45).toFixed(1)}px, ${(14 + liftFactor * 16).toFixed(1)}px, -24px) scale(${shadowScale.toFixed(2)})`;
          shadowEl.style.opacity = shadowOpacity.toFixed(2);
        }
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [seedTilts]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = e.clientX - (rect.left + rect.width / 2);
    const cy = e.clientY - (rect.top + rect.height / 2);
    mouseRef.current = { x: cx, y: cy, active: e.pointerType === 'mouse' };

    if (tooltipRef.current && e.pointerType === 'mouse') {
      tooltipRef.current.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY - 14}px, 0)`;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const now = e.timeStamp;
    const dt = Math.max((now - drag.lastTime) / 1000, 0.004);
    const dxStep = e.clientX - drag.lastX;
    const dyStep = e.clientY - drag.lastY;
    const totalMove = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (totalMove >= 6) drag.moved = true;

    drag.vx = drag.vx * 0.65 + (dxStep / dt) * 0.35;
    drag.vy = drag.vy * 0.65 + (dyStep / dt) * 0.35;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastTime = now;

    if (drag.kind === 'stage' && modeRef.current === 'orbit' && !focusedIdRef.current) {
      orbitAngleRef.current += dxStep / Math.max(rect.width * 1.4, 600);
    } else if (drag.kind === 'stage' && modeRef.current === 'grid' && !focusedIdRef.current) {
      gridScrollRef.current = Math.max(-120, Math.min(260, gridScrollRef.current - dyStep));
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (focusedIdRef.current) return;
    if ((e.target as HTMLElement).closest('button, a, input, [role="button"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'stage',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: e.timeStamp,
      vx: 0,
      vy: 0,
      moved: false,
      cardStartX: 0,
      cardStartY: 0,
    };
  };

  const handleCardPointerDown = (item: HomeCatalogItem, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const state = springsRef.current[item.id];
    if (!state) return;

    if (focusedIdRef.current === item.id) {
      setIsCoverOpen((prev) => !prev);
      return;
    }

    stageRef.current?.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'card',
      itemId: item.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: e.timeStamp,
      vx: 0,
      vy: 0,
      moved: false,
      cardStartX: state.x,
      cardStartY: state.y,
    };
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (drag.kind === 'stage') {
      if (modeRef.current === 'orbit' && drag.moved) {
        orbitVelRef.current = Math.max(-0.55, Math.min(0.55, drag.vx / 2600));
      }
      return;
    }

    if (drag.kind === 'card' && drag.itemId) {
      const item = catalogRef.current.find((i) => i.id === drag.itemId);
      if (!drag.moved) {
        openFocus(drag.itemId);
        return;
      }

      const state = springsRef.current[drag.itemId];
      if (state) {
        state.vx = Math.max(-2400, Math.min(2400, drag.vx * 0.95));
        state.vy = Math.max(-2400, Math.min(2400, drag.vy * 0.95));
        state.vrz = Math.max(-280, Math.min(280, drag.vx * 0.08));
      }
      const speed = Math.hypot(drag.vx, drag.vy);
      if (item && speed > 340) {
        showToast(`${item.shortTitle} dilempar, kembali ke orbit`);
      }
    }
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (focusedIdRef.current) return;
    if (modeRef.current === 'orbit') {
      orbitVelRef.current = Math.max(
        -0.65,
        Math.min(0.65, orbitVelRef.current + (e.deltaY + e.deltaX) * 0.00028)
      );
    } else {
      gridScrollRef.current = Math.max(-120, Math.min(280, gridScrollRef.current + e.deltaY * 0.45));
    }
  };

  const focusedItem = useMemo(
    () => (focusedId ? allCatalogItems.find((i) => i.id === focusedId) ?? null : null),
    [focusedId, allCatalogItems]
  );

  const focusedIndex = useMemo(
    () => (focusedId ? orderedItems.findIndex((i) => i.id === focusedId) : -1),
    [focusedId, orderedItems]
  );

  const activeMiniItem = allCatalogItems[miniIndex % Math.max(allCatalogItems.length, 1)] ?? HOME_CATALOG[0];
  const centerHeroVisible = viewMode === 'orbit' && !focusedId;

  return (
    <main className="relative w-full h-[100dvh] overflow-hidden bg-[var(--paper)] text-[var(--ink)]">
      {/* Top Bar */}
      <HeroTopBar
        items={allCatalogItems}
        categoryCount={HOME_CATEGORIES.length - 1}
        cartAnchorRef={cartAnchorRef}
        onSelectSearchItem={(id) => openFocus(id)}
      />

      {/* Full-Screen 3D Spring Physics Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onPointerLeave={() => {
          mouseRef.current.active = false;
          setHoveredItem(null);
          hoveredIdRef.current = null;
        }}
        onWheel={handleStageWheel}
        style={{ perspective: '1900px' }}
        className="relative w-full h-full touch-none overflow-hidden"
      >
        {/* Center Swiss Editorial Hero (visible in Orbit mode when not focused) */}
        <div
          aria-hidden={!centerHeroVisible}
          className={`absolute inset-0 z-20 flex flex-col items-center justify-center px-5 text-center pointer-events-none transition-all duration-300 ${
            centerHeroVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
          }`}
        >
          <div className="max-w-3xl mx-auto pt-10 sm:pt-8">
            <h1
              className="font-heading font-medium text-[var(--ink)] leading-[1.02] tracking-[-0.045em]"
              style={{ fontSize: 'clamp(40px, 5.6vw, 92px)' }}
            >
              <span className="block overflow-hidden pb-1">
                <span className="animate-mask-up">Satu Rak untuk</span>
              </span>
              <span className="block overflow-hidden pb-1.5">
                <span className="animate-mask-up delay-75 inline-flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3.5">
                  <span>Setiap</span>
                  {/* Interactive Rotating 3D Mini Mockup: berubah bentuk sesuai pin/stiker/photobooth & acak orbit saat diklik */}
                  <button
                    type="button"
                    tabIndex={centerHeroVisible ? 0 : -1}
                    onClick={handleShuffleOrbit}
                    aria-label="Acak ulang urutan orbit katalog"
                    title="Klik untuk mengacak urutan orbit"
                    style={{ perspective: '500px' }}
                    className={`inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 align-middle transition-transform duration-200 hover:scale-110 active:scale-95 ${
                      centerHeroVisible ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                  >
                    <span
                      ref={miniBookRef}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={`relative block will-change-transform ${
                        activeMiniItem.category === 'photobooth'
                          ? 'w-8 h-12 sm:w-10 sm:h-14'
                          : 'w-11 h-11 sm:w-14 sm:h-14'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: activeMiniItem.coverBg,
                          color: activeMiniItem.coverInk,
                          transform: 'translateZ(3px)',
                        }}
                        className={`absolute inset-0 border-2 border-white shadow-[0_8px_18px_rgba(20,20,20,0.2)] flex items-center justify-center overflow-hidden ${
                          activeMiniItem.shape === 'round'
                            ? 'rounded-full'
                            : activeMiniItem.category === 'photobooth'
                              ? 'rounded-[4px]'
                              : 'rounded-[12px]'
                        }`}
                      >
                        <span className="relative z-10 text-[9px] sm:text-[10px] font-heading font-bold leading-none">
                          {activeMiniItem.sizeLabel}
                        </span>
                        {activeMiniItem.finish === 'holographic' && (
                          <span className="absolute inset-0 holo-foil-overlay pointer-events-none" />
                        )}
                        {activeMiniItem.finish === 'glossy' && (
                          <span className="absolute inset-0 glossy-dome-sheen pointer-events-none" />
                        )}
                      </span>
                    </span>
                  </button>
                  <span>Desainmu.</span>
                </span>
              </span>
            </h1>

            <p className="animate-fade-up delay-150 mt-4 text-sm sm:text-base text-[var(--mute)] leading-relaxed max-w-md mx-auto">
              Katalog pin custom, stiker die-cut, dan photobooth online. Langsung desain dan pesan tanpa perlu akun.
            </p>

            {/* Primary Black Pill CTA (46px, arrow rotates -45deg on hover) */}
            <div className="animate-fade-up delay-200 mt-6 flex items-center justify-center">
              <button
                type="button"
                tabIndex={centerHeroVisible ? 0 : -1}
                onClick={() => setViewMode('grid')}
                className={`group inline-flex items-center gap-2.5 px-6 h-[46px] rounded-full bg-[var(--ink)] text-white text-sm font-medium tracking-[-0.01em] hover:bg-[#2A2A2A] active:scale-[0.98] transition-all ${
                  centerHeroVisible ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <span>Lihat Koleksi</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:-rotate-45"
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Minimalist Category Chips */}
            <div
              role="group"
              aria-label="Filter kategori produk"
              className={`animate-fade-up delay-250 mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 ${
                centerHeroVisible ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              {HOME_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    tabIndex={centerHeroVisible ? 0 : -1}
                    aria-pressed={active}
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[34px] rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--ink)] border-[var(--ink)] text-white'
                        : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)] hover:border-[var(--ink)]'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className={active ? 'text-white/75' : 'text-[var(--mute)]'}>
                      {categoryCounts[cat.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Grid Mode Compact Top Controls (Kembali ke Orbit + Category Chips) */}
        {viewMode === 'grid' && !focusedId && (
          <div className="fixed top-[112px] sm:top-[116px] inset-x-0 z-30 flex justify-center px-3 pointer-events-none">
            <div className="pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-full editorial-glass border border-[var(--line)]">
              <button
                type="button"
                onClick={() => setViewMode('orbit')}
                className="group inline-flex items-center gap-1.5 px-4 min-h-[44px] sm:min-h-[36px] rounded-full bg-[var(--ink)] text-xs font-medium text-white hover:bg-[#2A2A2A] transition-colors"
              >
                <span>Kembali ke Orbit</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-rotate-45"
                  aria-hidden="true"
                />
              </button>
              {HOME_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex items-center gap-1 px-3 min-h-[44px] sm:min-h-[36px] rounded-full text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--ink)] text-white'
                        : 'text-[var(--ink)] hover:bg-[var(--surface)]'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className={active ? 'text-white/75' : 'text-[var(--mute)]'}>
                      {categoryCounts[cat.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3D Physical Pin, Sticker & Photobooth Mockups */}
        {allCatalogItems.map((item) => (
          <Merch3DCard
            key={item.id}
            item={item}
            width={metrics.cardW}
            height={metrics.cardH}
            isInteractive={!focusedId || focusedId === item.id}
            onRegisterCard={(el) => {
              cardElsRef.current[item.id] = el;
            }}
            onRegisterFlip={(el) => {
              flipElsRef.current[item.id] = el;
            }}
            onRegisterFoil={(el) => {
              foilElsRef.current[item.id] = el;
            }}
            onRegisterShadow={(el) => {
              shadowElsRef.current[item.id] = el;
            }}
            onPointerDown={(e) => handleCardPointerDown(item, e)}
            onPointerEnter={() => {
              if (!focusedIdRef.current) {
                hoveredIdRef.current = item.id;
                setHoveredItem(item);
              }
            }}
            onPointerLeave={() => {
              if (hoveredIdRef.current === item.id) {
                hoveredIdRef.current = null;
                setHoveredItem(null);
              }
            }}
            onKeyActivate={() => {
              if (focusedId === item.id) {
                setIsCoverOpen((prev) => !prev);
              } else {
                openFocus(item.id);
              }
            }}
          />
        ))}
      </div>

      {/* Focus View Detail Panel */}
      {focusedItem && (
        <FocusDetailPanel
          item={focusedItem}
          index={focusedIndex}
          total={allCatalogItems.length}
          isCoverOpen={isCoverOpen}
          onToggleCover={() => setIsCoverOpen((v) => !v)}
          onQuickAddCart={handleQuickAddCart}
          onPrev={() => stepFocus(-1)}
          onNext={() => stepFocus(1)}
          onClose={closeFocus}
        />
      )}

      {/* Cursor-Following Black Pill Tooltip */}
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className={`hidden md:flex fixed top-0 left-0 z-40 pointer-events-none items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--ink)] text-white text-xs font-medium shadow-[var(--shadow-card-hover)] transition-opacity duration-150 ${
          hoveredItem && !focusedId ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span>{hoveredItem?.title}</span>
        <span className="text-white/70">{hoveredItem?.priceSummary}</span>
      </div>

      {/* Fly-to-Cart Animated Ghost */}
      {flyGhost && (
        <div
          aria-hidden="true"
          style={{
            left: flyGhost.launched ? flyGhost.endX : flyGhost.startX,
            top: flyGhost.launched ? flyGhost.endY : flyGhost.startY,
            backgroundColor: flyGhost.bg,
            color: flyGhost.ink,
            transform: flyGhost.launched
              ? 'translate(-50%, -50%) scale(0.35) rotate(18deg)'
              : 'translate(-50%, -50%) scale(1) rotate(-6deg)',
            opacity: flyGhost.launched ? 0.15 : 1,
            transition: 'all 560ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="fixed z-50 pointer-events-none w-12 h-14 rounded-[4px] border border-black/15 shadow-[var(--shadow-sticker)] flex items-center justify-center text-[10px] font-heading font-bold"
        >
          {flyGhost.label}
        </div>
      )}

      {/* Bottom Corners: Micro-Hint (left) + Pause & Orbit | Grid Switch (right) */}
      {!focusedId && (
        <div className="fixed bottom-3 sm:bottom-5 inset-x-3 sm:inset-x-6 z-30 flex items-center justify-between gap-3 pointer-events-none">
          <p className="hidden md:block text-xs font-medium text-[var(--mute)]">
            Tarik untuk melempar · Gulir untuk memutar · Klik untuk membuka
          </p>

          <div className="ml-auto pointer-events-auto flex items-center gap-2">
            {viewMode === 'orbit' && (
              <button
                type="button"
                aria-label={autoRotate ? 'Jeda rotasi orbit otomatis' : 'Putar rotasi orbit otomatis'}
                aria-pressed={!autoRotate}
                onClick={() => setAutoRotate((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)] transition-colors"
              >
                {autoRotate ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Putar</span>
                  </>
                )}
              </button>
            )}

            <div
              role="group"
              aria-label="Mode tampilan katalog"
              className="inline-flex items-center p-1 rounded-full bg-[var(--surface)] border border-[var(--line)]"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'orbit'}
                onClick={() => setViewMode('orbit')}
                className={`px-4 min-h-[40px] rounded-full text-xs font-medium transition-colors ${
                  viewMode === 'orbit'
                    ? 'bg-[var(--ink)] text-white'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                Orbit
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`px-4 min-h-[40px] rounded-full text-xs font-medium transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[var(--ink)] text-white'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                Grid
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Black Pill Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 sm:bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[var(--ink)] text-white text-xs font-medium shadow-[var(--shadow-card-hover)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
