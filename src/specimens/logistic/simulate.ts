/** Birth of the period-4 cycle: the period-2 multiplier passes through −1. */
export const PERIOD_TWO_END = 1 + Math.sqrt(6);

/** Accumulation point of the period-doubling cascade, Feigenbaum's r∞. */
export const CHAOS_ONSET = 3.5699456718695445;

export type LogisticParams = {
  r: number;
  x0: number;
};

export type LogisticState = {
  r: number;
  x0: number;
  cobweb: number[];
  attractor: number[];
  lyapunov: number;
  fixedPoint: number;
  fixedSlope: number;
  diagramR: number[];
  diagramX: number[];
  escaped: boolean;
};

export function logisticMap(r: number, x: number): number {
  return r * x * (1 - x);
}

export function periodTwoPoints(r: number): [number, number] | null {
  if (!(r > 0)) return null;
  const disc = (r + 1) * (r - 3);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  return [(r + 1 + root) / (2 * r), (r + 1 - root) / (2 * r)];
}

export function simulateLogistic(params: LogisticParams, _seed: number): LogisticState {
  const r = params.r;
  const x0 = params.x0;
  const cobweb: number[] = [];
  let x = x0;
  cobweb.push(x);
  let escaped = !Number.isFinite(x);
  for (let i = 0; i < 36; i++) {
    x = logisticMap(r, x);
    cobweb.push(x);
    if (!Number.isFinite(x) || Math.abs(x) > 20) {
      escaped = true;
      break;
    }
  }
  let settled = x0;
  for (let i = 0; i < 2800; i++) {
    settled = logisticMap(r, settled);
    if (!Number.isFinite(settled) || Math.abs(settled) > 20) {
      escaped = true;
      break;
    }
  }
  const attractor: number[] = [];
  let lyapunovSum = 0;
  let lyapunovCount = 0;
  let cursor = settled;
  for (let i = 0; i < 240; i++) {
    if (!Number.isFinite(cursor)) {
      escaped = true;
      break;
    }
    attractor.push(cursor);
    const slope = Math.abs(r * (1 - 2 * cursor));
    lyapunovSum += Math.log(Math.max(slope, 1e-15));
    lyapunovCount += 1;
    cursor = logisticMap(r, cursor);
    if (Math.abs(cursor) > 20) {
      escaped = true;
      attractor.push(cursor);
      break;
    }
  }
  const diagramR: number[] = [];
  const diagramX: number[] = [];
  const columns = 200;
  const r0 = 2.45;
  const r1 = 4;
  for (let col = 0; col < columns; col++) {
    const rr = r0 + ((r1 - r0) * col) / (columns - 1);
    let y = x0 > 0 && x0 < 1 ? x0 : 0.4;
    let finite = true;
    for (let i = 0; i < 220; i++) {
      y = logisticMap(rr, y);
      if (!Number.isFinite(y) || y < -1 || y > 2) {
        finite = false;
        break;
      }
    }
    if (!finite) continue;
    for (let i = 0; i < 16; i++) {
      y = logisticMap(rr, y);
      if (!Number.isFinite(y) || y < -0.05 || y > 1.05) break;
      diagramR.push(rr);
      diagramX.push(y);
    }
  }
  return {
    r,
    x0,
    cobweb,
    attractor,
    lyapunov: lyapunovCount > 0 ? lyapunovSum / lyapunovCount : Number.NaN,
    fixedPoint: 1 - 1 / r,
    fixedSlope: Math.abs(2 - r),
    diagramR,
    diagramX,
    escaped,
  };
}
