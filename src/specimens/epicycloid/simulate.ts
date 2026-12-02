export type EpicycloidParams = {
  /** 0 rolls outside (epicycloid). 1 rolls inside (hypocycloid). */
  kind: number;
  fixedRadius: number;
  rollingRadius: number;
  /** Pen distance divided by the rolling radius. 1 puts the pen on the rim. */
  penRatio: number;
  /** Fractional slip in the roll angle. 0 is rolling without slip. */
  slip: number;
};

export type EpicycloidPoint = {
  theta: number;
  x: number;
  y: number;
};

export type EpicycloidState = {
  points: EpicycloidPoint[];
  a: number;
  b: number;
  d: number;
  kind: number;
  k: number;
  turns: number;
  closureError: number;
  arcLength: number;
  expectedLength: number;
  cuspCount: number;
  cuspRadius: number;
  outside: boolean;
  degenerate: boolean;
};

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y > 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

/** Turns needed to close when a/b is a rational p/q with q ≤ 12. Otherwise 0. */
export function closureTurns(a: number, b: number): number {
  if (!(b > 0) || !Number.isFinite(a)) return 0;
  const ratio = a / b;
  let bestP = 1;
  let bestQ = 1;
  let bestErr = Infinity;
  for (let q = 1; q <= 12; q++) {
    const p = Math.round(ratio * q);
    if (p <= 0) continue;
    const err = Math.abs(ratio - p / q);
    if (err < bestErr - 1e-15) {
      bestErr = err;
      bestP = p;
      bestQ = q;
    }
  }
  if (bestErr > 2e-6) return 0;
  return bestQ / gcd(bestP, bestQ);
}

export function roulettePoint(
  theta: number,
  a: number,
  b: number,
  d: number,
  outside: boolean,
  slip: number,
): { x: number; y: number } {
  const roll = (outside ? (a + b) / b : (a - b) / b) * (1 + slip);
  if (outside) {
    return {
      x: (a + b) * Math.cos(theta) - d * Math.cos(roll * theta),
      y: (a + b) * Math.sin(theta) - d * Math.sin(roll * theta),
    };
  }
  return {
    x: (a - b) * Math.cos(theta) + d * Math.cos(roll * theta),
    y: (a - b) * Math.sin(theta) - d * Math.sin(roll * theta),
  };
}

export function simulateEpicycloid(params: EpicycloidParams, _seed: number): EpicycloidState {
  const outside = Math.round(params.kind) !== 1;
  const a = params.fixedRadius;
  const b = params.rollingRadius;
  const d = params.penRatio * b;
  const slip = params.slip;
  const degenerate = !outside && !(a > b + 1e-6);
  const k = b > 0 ? a / b : Number.NaN;
  const turns = closureTurns(a, b);
  const count = 2400;
  const span = 2 * Math.PI * (turns > 0 ? turns : 1);
  const points: EpicycloidPoint[] = [];
  for (let i = 0; i <= count; i++) {
    const theta = (span * i) / count;
    const at = degenerate ? { x: Number.NaN, y: Number.NaN } : roulettePoint(theta, a, b, d, outside, slip);
    points.push({ theta, x: at.x, y: at.y });
  }
  const first = points[0];
  const last = points[points.length - 1];
  const closureError =
    first && last && turns > 0 ? Math.hypot(last.x - first.x, last.y - first.y) : Number.POSITIVE_INFINITY;
  const oneTurn = sampleTurn(a, b, d, outside, slip, degenerate);
  const arcLength = polylineLength(oneTurn);
  const integer = Number.isFinite(k) && Math.abs(k - Math.round(k)) < 1e-6;
  const expectedLength = !integer || Math.abs(params.penRatio - 1) > 1e-6 || Math.abs(slip) > 1e-8 || degenerate
    ? Number.NaN
    : outside
      ? 8 * (a + b)
      : 8 * (a - b);
  const cusps = findCusps(oneTurn);
  const cuspRadius =
    cusps.length > 0 ? cusps.reduce((sum, point) => sum + Math.hypot(point.x, point.y), 0) / cusps.length : Number.NaN;
  return {
    points,
    a,
    b,
    d,
    kind: outside ? 0 : 1,
    k,
    turns,
    closureError,
    arcLength,
    expectedLength,
    cuspCount: cusps.length,
    cuspRadius,
    outside,
    degenerate,
  };
}

function sampleTurn(
  a: number,
  b: number,
  d: number,
  outside: boolean,
  slip: number,
  degenerate: boolean,
): EpicycloidPoint[] {
  const count = 2400;
  const points: EpicycloidPoint[] = [];
  for (let i = 0; i <= count; i++) {
    const theta = (2 * Math.PI * i) / count;
    const at = degenerate ? { x: Number.NaN, y: Number.NaN } : roulettePoint(theta, a, b, d, outside, slip);
    points.push({ theta, x: at.x, y: at.y });
  }
  return points;
}

function polylineLength(points: EpicycloidPoint[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (!prev || !curr) continue;
    length += Math.hypot(curr.x - prev.x, curr.y - prev.y);
  }
  return length;
}

function findCusps(points: EpicycloidPoint[]): EpicycloidPoint[] {
  const speed: number[] = [];
  let maxSpeed = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const value = prev && curr ? Math.hypot(curr.x - prev.x, curr.y - prev.y) : Number.POSITIVE_INFINITY;
    speed.push(value);
    if (Number.isFinite(value)) maxSpeed = Math.max(maxSpeed, value);
  }
  const cusps: EpicycloidPoint[] = [];
  const gate = 0.08 * maxSpeed;
  const n = speed.length;
  for (let i = 0; i < n; i++) {
    const v0 = speed[(i - 1 + n) % n] ?? Infinity;
    const v1 = speed[i] ?? Infinity;
    const v2 = speed[(i + 1) % n] ?? Infinity;
    if (v1 <= v0 && v1 < v2 && v1 < gate) {
      const point = points[i + 1];
      if (point && Number.isFinite(point.x)) cusps.push(point);
    }
  }
  const kept: EpicycloidPoint[] = [];
  for (const cusp of cusps) {
    const near = kept.some((other) => {
      const dTheta = Math.atan2(Math.sin(cusp.theta - other.theta), Math.cos(cusp.theta - other.theta));
      return Math.abs(dTheta) < 0.2;
    });
    if (!near) kept.push(cusp);
  }
  return kept;
}
