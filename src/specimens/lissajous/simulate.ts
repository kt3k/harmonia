import { GOLDEN_RATIO } from "../../core/numbers.js";

export type LissajousParams = {
  freqX: number;
  freqY: number;
  phaseDeg: number;
  amplitude: number;
  /** 0 keeps ωy = freqY. 1 sets ωy / ωx to the golden ratio. */
  irrational: number;
  /** Exponential decay. A Lissajous figure is undamped. */
  damping: number;
};

export type LissajousSample = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

export type LissajousState = {
  samples: LissajousSample[];
  omegaX: number;
  omegaY: number;
  amplitude: number;
  closureError: number;
  mirrorError: number;
  centralError: number;
  energyError: number;
  xCrossings: number;
  yCrossings: number;
  maxAbsX: number;
  maxAbsY: number;
};

const SAMPLES = 960;

export function simulateLissajous(params: LissajousParams, _seed: number): LissajousState {
  const freqX = Math.max(1, Math.round(params.freqX));
  const freqY = Math.max(1, Math.round(params.freqY));
  const irrational = Math.round(params.irrational) === 1;
  const omegaX = freqX;
  const omegaY = irrational ? freqX * GOLDEN_RATIO : freqY;
  const amplitude = Math.abs(params.amplitude) > 1e-9 ? Math.abs(params.amplitude) : 1;
  const delta = (params.phaseDeg * Math.PI) / 180;
  const gamma = params.damping;
  const samples: LissajousSample[] = [];
  let maxAbsX = 0;
  let maxAbsY = 0;
  let energyError = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const t = (2 * Math.PI * i) / SAMPLES;
    const env = Math.exp(-gamma * t);
    const px = omegaX * t + delta;
    const py = omegaY * t;
    const sx = Math.sin(px);
    const cx = Math.cos(px);
    const sy = Math.sin(py);
    const cy = Math.cos(py);
    const x = amplitude * env * sx;
    const y = amplitude * env * sy;
    const vx = amplitude * env * (-gamma * sx + omegaX * cx);
    const vy = amplitude * env * (-gamma * sy + omegaY * cy);
    const ex = (x / amplitude) ** 2 + (vx / (amplitude * omegaX)) ** 2;
    const ey = (y / amplitude) ** 2 + (vy / (amplitude * omegaY)) ** 2;
    energyError = Math.max(energyError, Math.abs(ex - 1), Math.abs(ey - 1));
    maxAbsX = Math.max(maxAbsX, Math.abs(x));
    maxAbsY = Math.max(maxAbsY, Math.abs(y));
    samples.push({ t, x, y, vx, vy });
  }
  const envT = Math.exp(-gamma * 2 * Math.PI);
  const xT = amplitude * envT * Math.sin(omegaX * 2 * Math.PI + delta);
  const yT = amplitude * envT * Math.sin(omegaY * 2 * Math.PI);
  const first = samples[0];
  const closureError = first ? Math.hypot(xT - first.x, yT - first.y) : Number.POSITIVE_INFINITY;
  const { mirrorError, centralError } = symmetryErrors(samples);
  return {
    samples,
    omegaX,
    omegaY,
    amplitude,
    closureError,
    mirrorError,
    centralError,
    energyError,
    xCrossings: crossings(samples.map((sample) => sample.x)),
    yCrossings: crossings(samples.map((sample) => sample.y)),
    maxAbsX,
    maxAbsY,
  };
}

export function symmetryErrors(samples: LissajousSample[]): { mirrorError: number; centralError: number } {
  const n = samples.length;
  let mirrorError = 0;
  let centralError = 0;
  for (let k = 0; k < n; k++) {
    const a = samples[k];
    const b = samples[(n - k) % n];
    if (!a || !b) continue;
    mirrorError = Math.max(mirrorError, Math.hypot(a.x - b.x, a.y + b.y));
    centralError = Math.max(centralError, Math.hypot(a.x + b.x, a.y + b.y));
  }
  return { mirrorError, centralError };
}

/** Sign changes around a closed list, skipping samples that land on zero. */
export function crossings(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  let start = -1;
  for (let i = 0; i < n; i++) {
    if (values[i] !== 0) {
      start = i;
      break;
    }
  }
  if (start < 0) return 0;
  let count = 0;
  let prev = Math.sign(values[start] ?? 0);
  for (let step = 1; step <= n; step++) {
    const value = values[(start + step) % n];
    if (value === undefined || value === 0) continue;
    const sign = Math.sign(value);
    if (sign !== prev) count += 1;
    prev = sign;
  }
  return count;
}
