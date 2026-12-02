import { isFibonacci } from "../../core/numbers.js";

export type PhyllotaxisParams = {
  count: number;
  scale: number;
  /** Divergence angle in degrees. The golden angle is 180(3−√5). */
  angleDeg: number;
  /** Vogel's disk uses 1/2, so that each floret claims the same area. */
  radialExponent: number;
};

export type Floret = {
  i: number;
  x: number;
  y: number;
  r: number;
  theta: number;
};

export type PhyllotaxisState = {
  points: Floret[];
  /** Dominant nearest-neighbor index steps, most common first. */
  families: number[];
  familyCounts: number[];
  /** Minimum pairwise distance among florets, in the same units as scale. */
  minSeparation: number;
  /** Fraction of points that share an angle with another, within 1e-8 rad. */
  collisionFraction: number;
  /** Max |π(r_{i+1}² − r_i²) − π c²| / (π c²). Zero when radialExponent is 1/2. */
  areaVariation: number;
};

export function floretRadius(index: number, scale: number, exponent: number): number {
  if (index <= 0) return 0;
  return scale * Math.pow(index, exponent);
}

export function simulatePhyllotaxis(params: PhyllotaxisParams, _seed: number): PhyllotaxisState {
  const count = Math.max(2, Math.round(params.count));
  const angle = (params.angleDeg * Math.PI) / 180;
  const points: Floret[] = [];
  for (let i = 0; i < count; i++) {
    const r = floretRadius(i, params.scale, params.radialExponent);
    const theta = i * angle;
    points.push({
      i,
      r,
      theta,
      x: r * Math.cos(theta),
      y: r * Math.sin(theta),
    });
  }
  const { families, familyCounts } = parastichyFamilies(points);
  return {
    points,
    families,
    familyCounts,
    minSeparation: minimumSeparation(points),
    collisionFraction: angularCollisionFraction(points),
    areaVariation: areaVariation(points, params.scale),
  };
}

export function parastichyFamilies(points: Floret[]): { families: number[]; familyCounts: number[] } {
  const n = points.length;
  const hist = new Map<number, number>();
  const i0 = Math.floor(n * 0.22);
  const i1 = Math.floor(n * 0.72);
  for (let i = i0; i < i1; i++) {
    const pi = points[i];
    if (!pi) continue;
    let best = Infinity;
    let second = Infinity;
    let j1 = -1;
    let j2 = -1;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const pj = points[j];
      if (!pj) continue;
      const dx = pi.x - pj.x;
      const dy = pi.y - pj.y;
      const d = dx * dx + dy * dy;
      if (d < best) {
        second = best;
        j2 = j1;
        best = d;
        j1 = j;
      } else if (d < second) {
        second = d;
        j2 = j;
      }
    }
    for (const j of [j1, j2]) {
      if (j < 0) continue;
      const step = Math.abs(i - j);
      if (step === 0) continue;
      hist.set(step, (hist.get(step) ?? 0) + 1);
    }
  }
  const ranked = [...hist.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const families = ranked.slice(0, 2).map(([step]) => step);
  const familyCounts = ranked.slice(0, 2).map(([, count]) => count);
  return { families, familyCounts };
}

export function familiesAreConsecutiveFibonacci(families: number[]): boolean {
  const a = families[0];
  const b = families[1];
  if (a === undefined || b === undefined) return false;
  if (!isFibonacci(a) || !isFibonacci(b)) return false;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let x = 1;
  let y = 1;
  while (y < hi) {
    const z = x + y;
    x = y;
    y = z;
  }
  return x === lo && y === hi;
}

function minimumSeparation(points: Floret[]): number {
  const n = points.length;
  let min = Infinity;
  const i0 = Math.max(1, Math.floor(n * 0.05));
  for (let i = i0; i < n; i++) {
    const pi = points[i];
    if (!pi) continue;
    let best = Infinity;
    for (let j = 0; j < i; j++) {
      const pj = points[j];
      if (!pj) continue;
      const dx = pi.x - pj.x;
      const dy = pi.y - pj.y;
      const d = dx * dx + dy * dy;
      if (d < best) best = d;
    }
    if (best < min) min = best;
  }
  return Math.sqrt(min);
}

function angularCollisionFraction(points: Floret[]): number {
  const n = points.length;
  if (n < 2) return 0;
  const angles = points.map((p) => positiveMod(p.theta, Math.PI * 2)).sort((a, b) => a - b);
  let collisions = 0;
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const b = angles[(i + 1) % angles.length];
    if (a === undefined || b === undefined) continue;
    const gap = i === angles.length - 1 ? b + Math.PI * 2 - a : b - a;
    if (gap < 1e-8) collisions += 1;
  }
  return collisions / n;
}

function areaVariation(points: Floret[], scale: number): number {
  if (!(scale > 0) || points.length < 3) return Number.POSITIVE_INFINITY;
  const target = scale * scale;
  let max = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (!prev || !curr) continue;
    const ring = curr.r * curr.r - prev.r * prev.r;
    max = Math.max(max, Math.abs(ring - target) / target);
  }
  return max;
}

function positiveMod(value: number, modulus: number): number {
  const m = value % modulus;
  return m < 0 ? m + modulus : m;
}
