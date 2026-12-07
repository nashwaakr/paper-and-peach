export interface SpringState {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  opacity: number;
  open: number;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  vrz: number;
  vscale: number;
  vopacity: number;
  vopen: number;
}

export interface SpringTarget {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  opacity: number;
  open: number;
}

export interface SpringConfig {
  stiffness: number;
  damping: number;
}

export function createInitialSpringState(target: SpringTarget): SpringState {
  return {
    ...target,
    vx: 0,
    vy: 0,
    vz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    vscale: 0,
    vopacity: 0,
    vopen: 0,
  };
}

/** Integrasi fisika pegas dengan 4 substeps per frame untuk gerakan 60fps stabil. */
export function stepSpringState(
  state: SpringState,
  target: SpringTarget,
  dtSeconds: number,
  config: SpringConfig = { stiffness: 155, damping: 19 },
  substeps = 4
): void {
  const clampedDt = Math.min(Math.max(dtSeconds, 0.001), 0.05);
  const subDt = clampedDt / substeps;
  const k = config.stiffness;
  const c = config.damping;
  const kOpen = config.stiffness * 0.9;
  const cOpen = config.damping * 1.05;

  for (let i = 0; i < substeps; i++) {
    const ax = (target.x - state.x) * k - state.vx * c;
    const ay = (target.y - state.y) * k - state.vy * c;
    const az = (target.z - state.z) * k - state.vz * c;
    const arx = (target.rx - state.rx) * k - state.vrx * c;
    const ary = (target.ry - state.ry) * k - state.vry * c;
    const arz = (target.rz - state.rz) * k - state.vrz * c;
    const asc = (target.scale - state.scale) * k - state.vscale * c;
    const aop = (target.opacity - state.opacity) * (k * 1.2) - state.vopacity * (c * 1.15);
    const aopen = (target.open - state.open) * kOpen - state.vopen * cOpen;

    state.vx += ax * subDt;
    state.vy += ay * subDt;
    state.vz += az * subDt;
    state.vrx += arx * subDt;
    state.vry += ary * subDt;
    state.vrz += arz * subDt;
    state.vscale += asc * subDt;
    state.vopacity += aop * subDt;
    state.vopen += aopen * subDt;

    state.x += state.vx * subDt;
    state.y += state.vy * subDt;
    state.z += state.vz * subDt;
    state.rx += state.vrx * subDt;
    state.ry += state.vry * subDt;
    state.rz += state.vrz * subDt;
    state.scale += state.vscale * subDt;
    state.opacity += state.vopacity * subDt;
    state.open += state.vopen * subDt;
  }

  state.opacity = Math.max(0, Math.min(1, state.opacity));
  state.open = Math.max(0, Math.min(180, state.open));
}

export interface OrbitPoint {
  x: number;
  y: number;
  tangentAngleDeg: number;
}

/** Tabel jalur superellipse berjarak busur seragam (|x/rx|^n + |y/ry|^n = 1). */
export function buildSuperellipseLUT(
  rx: number,
  ry: number,
  exponent = 2.6,
  samples = 360
): OrbitPoint[] {
  const raw: { x: number; y: number; s: number }[] = [];
  let totalLen = 0;

  for (let i = 0; i <= samples; i++) {
    const theta = (i / samples) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / exponent) * rx;
    const y = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / exponent) * ry;
    if (i > 0) {
      const prev = raw[i - 1];
      totalLen += Math.hypot(x - prev.x, y - prev.y);
    }
    raw.push({ x, y, s: totalLen });
  }

  const uniform: OrbitPoint[] = [];
  let cursor = 0;
  for (let i = 0; i < samples; i++) {
    const targetS = (i / samples) * totalLen;
    while (cursor < raw.length - 2 && raw[cursor + 1].s < targetS) {
      cursor++;
    }
    const a = raw[cursor];
    const b = raw[cursor + 1];
    const span = b.s - a.s || 1;
    const t = (targetS - a.s) / span;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const tangentAngleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    uniform.push({ x, y, tangentAngleDeg });
  }

  return uniform;
}

export function sampleSuperellipse(lut: OrbitPoint[], normalizedProgress: number): OrbitPoint {
  const n = lut.length;
  if (n === 0) return { x: 0, y: 0, tangentAngleDeg: 0 };
  const wrapped = ((normalizedProgress % 1) + 1) % 1;
  const exact = wrapped * n;
  const idx0 = Math.floor(exact) % n;
  const idx1 = (idx0 + 1) % n;
  const frac = exact - Math.floor(exact);
  const p0 = lut[idx0];
  const p1 = lut[idx1];
  return {
    x: p0.x + (p1.x - p0.x) * frac,
    y: p0.y + (p1.y - p0.y) * frac,
    tangentAngleDeg: p0.tangentAngleDeg,
  };
}

export interface ViewportMetrics {
  width: number;
  height: number;
  isMobile: boolean;
  cardW: number;
  cardH: number;
}

export function getViewportMetrics(width: number, height: number): ViewportMetrics {
  const isMobile = width < 760;
  const cardW = isMobile
    ? Math.min(Math.round(width * 0.3), 132)
    : Math.max(134, Math.min(Math.round(width * 0.112), 160));
  const cardH = Math.round(cardW * 1.28);
  return { width, height, isMobile, cardW, cardH };
}

/**
 * Target Orbit Superellipse:
 * Item yang melintasi area atas tengah (di sekitar stacked wordmark & search bar)
 * otomatis terangkat naik sedikit ke tepi atas dan mengecil agar tidak menutupi logo/search bar.
 */
export function computeOrbitTarget(
  lut: OrbitPoint[],
  index: number,
  total: number,
  orbitOffset: number,
  metrics: ViewportMetrics,
  seedTilt: number
): SpringTarget {
  const progress = index / Math.max(total, 1) + orbitOffset;
  const pt = sampleSuperellipse(lut, progress);

  const x = pt.x;
  let y = pt.y + (metrics.isMobile ? 20 : 24);
  let scale = 1;

  // Zona top-center (wordmark + 340px search bar): naik dan mengecil halus
  const topZoneHalfW = metrics.isMobile ? 145 : 230;
  const isUpperHalf = y < -metrics.height * 0.16;
  if (isUpperHalf && Math.abs(x) < topZoneHalfW) {
    const closeness = 1 - Math.abs(x) / topZoneHalfW; // 0..1
    const smooth = closeness * closeness * (3 - 2 * closeness);
    y -= smooth * (metrics.isMobile ? 42 : 76);
    scale = 1 - smooth * 0.24;
  }

  const normX = x / Math.max(metrics.width * 0.5, 1);
  const normY = y / Math.max(metrics.height * 0.5, 1);
  const rz = normX * 8 + seedTilt;
  const ry = -normX * 13;
  const rx = normY * 6;

  return {
    x,
    y,
    z: 0,
    rx,
    ry,
    rz,
    scale,
    opacity: 1,
    open: 0,
  };
}

/** Target Grid terpusat: 6 kolom desktop, 4 tablet, 3 mobile (<760px). */
export function computeGridTarget(
  visibleIndex: number,
  visibleCount: number,
  metrics: ViewportMetrics,
  scrollOffsetY: number
): SpringTarget {
  const cols = metrics.isMobile ? 3 : metrics.width < 1100 ? 4 : Math.min(6, Math.max(visibleCount, 1));
  const gapX = metrics.isMobile ? 14 : 28;
  const gapY = metrics.isMobile ? 22 : 34;
  const gridScale = metrics.isMobile ? 0.86 : 0.98;
  const cellW = metrics.cardW * gridScale + gapX;
  const cellH = metrics.cardH * gridScale + gapY;

  const row = Math.floor(visibleIndex / cols);
  const col = visibleIndex % cols;
  const totalRows = Math.ceil(visibleCount / cols);
  const itemsInThisRow = row === totalRows - 1 ? visibleCount - row * cols : cols;

  const rowWidth = (itemsInThisRow - 1) * cellW;
  const totalHeight = (totalRows - 1) * cellH;
  const baseCenterY = metrics.isMobile ? 52 : 52;

  const x = col * cellW - rowWidth / 2;
  const y = row * cellH - totalHeight / 2 + baseCenterY - scrollOffsetY;

  return {
    x,
    y,
    z: 10,
    rx: 2,
    ry: -4,
    rz: 0,
    scale: gridScale,
    opacity: 1,
    open: 0,
  };
}

/** Target Focus View: item terpilih membesar di kiri (desktop) atau atas-tengah (mobile <760px). */
export function computeFocusTarget(
  isFocused: boolean,
  showBackSide: boolean,
  fallbackOrbit: SpringTarget,
  metrics: ViewportMetrics
): SpringTarget {
  if (isFocused) {
    if (metrics.isMobile) {
      return {
        x: 0,
        y: -metrics.height * 0.2,
        z: 145,
        rx: 5,
        ry: showBackSide ? -12 : -14,
        rz: 0,
        scale: 1.24,
        opacity: 1,
        open: showBackSide ? 180 : 0,
      };
    }

    const focusX = -Math.min(metrics.width * 0.21, 250);
    return {
      x: focusX,
      y: 26,
      z: 175,
      rx: 4,
      ry: showBackSide ? -10 : -16,
      rz: 0,
      scale: Math.min(1.8, Math.max(1.48, metrics.width / 820)),
      opacity: 1,
      open: showBackSide ? 180 : 0,
    };
  }

  const angle = Math.atan2(fallbackOrbit.y, fallbackOrbit.x || 1);
  const exitDist = Math.max(metrics.width, metrics.height) * 0.85;
  return {
    x: Math.cos(angle) * exitDist,
    y: Math.sin(angle) * exitDist,
    z: -160,
    rx: 0,
    ry: 0,
    rz: fallbackOrbit.rz * 1.4,
    scale: 0.72,
    opacity: 0,
    open: 0,
  };
}
