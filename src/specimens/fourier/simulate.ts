import { GIBBS_CONSTANT } from "../../core/numbers.js";

export type FourierParams = {
  /** Number of harmonics retained. Interpretation depends on harmonicMode. */
  terms: number;
  /** 0 classical partial sum, 1 Lanczos σ-approximation. */
  sigma: number;
  /**
   * 0 odd harmonics only (the square wave),
   * 1 every integer harmonic with the odd-harmonic amplitude,
   * 2 even harmonics only.
   */
  harmonicMode: number;
  /** Multiplies every coefficient. The square wave is amplitude 1. */
  amplitude: number;
  /**
   * Coefficient decay. The square wave is b_n ∝ n^{−decay} with decay = 1.
   * decay = 0 keeps coefficients from shrinking, and the partial sums leave the plate.
   */
  decay: number;
};

export type FourierState = {
  terms: number;
  harmonics: number[];
  coefficients: number[];
  /** Samples of the partial sum on (−π, π). */
  xs: number[];
  ys: number[];
  /** Reference square wave, ±1 times amplitude, sampled on the same grid. Open at 0. */
  square: number[];
  atHalfPi: number;
  /** max S(x) − amplitude, measured on (0, π/2). */
  overshoot: number;
  peakX: number;
  peakY: number;
  symmetryError: number;
  energy: number;
  maxAbs: number;
  gibbsConstant: number;
};

const SAMPLE_COUNT = 1400;

export function squareWaveHarmonics(terms: number, mode: number): number[] {
  const nTerms = Math.max(1, Math.round(terms));
  const harmonics: number[] = [];
  if (mode === 1) {
    for (let n = 1; n <= nTerms; n++) harmonics.push(n);
    return harmonics;
  }
  if (mode === 2) {
    for (let k = 1; k <= nTerms; k++) harmonics.push(2 * k);
    return harmonics;
  }
  for (let k = 0; k < nTerms; k++) harmonics.push(2 * k + 1);
  return harmonics;
}

/** Classical square-wave coefficient, before σ or a wrong mode. b_n = 4/(π n) for n odd. */
export function classicalCoefficient(n: number): number {
  if (n % 2 === 0) return 0;
  return 4 / (Math.PI * n);
}

export function coefficientFor(n: number, params: FourierParams, highest: number): number {
  const mode = Math.round(params.harmonicMode);
  let b = 0;
  if (mode === 0) b = classicalCoefficient(n);
  else if (mode === 1) b = 4 / (Math.PI * n);
  else b = n % 2 === 0 ? 4 / (Math.PI * n) : 0;
  if (Math.round(params.sigma) === 1) {
    const x = n / (highest + 1);
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    b *= sinc;
  }
  const decay = Number.isFinite(params.decay) ? params.decay : 1;
  b *= Math.pow(n, 1 - decay);
  return b * params.amplitude;
}

export function partialSumAt(x: number, harmonics: number[], coefficients: number[]): number {
  let sum = 0;
  for (let i = 0; i < harmonics.length; i++) {
    const n = harmonics[i];
    const b = coefficients[i];
    if (n === undefined || b === undefined) continue;
    sum += b * Math.sin(n * x);
  }
  return sum;
}

export function simulateFourier(params: FourierParams, _seed: number): FourierState {
  const harmonics = squareWaveHarmonics(params.terms, params.harmonicMode);
  const highest = harmonics[harmonics.length - 1] ?? 1;
  const coefficients = harmonics.map((n) => coefficientFor(n, params, highest));
  const xs: number[] = [];
  const ys: number[] = [];
  const square: number[] = [];
  let maxAbs = 0;
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const x = -Math.PI + (2 * Math.PI * i) / SAMPLE_COUNT;
    const y = partialSumAt(x, harmonics, coefficients);
    xs.push(x);
    ys.push(y);
    const s = x === 0 ? params.amplitude : Math.sign(x) * params.amplitude;
    square.push(s);
    maxAbs = Math.max(maxAbs, Math.abs(y));
  }
  const atHalfPi = partialSumAt(Math.PI / 2, harmonics, coefficients);
  const peak = locateFirstPeak(harmonics, coefficients);
  let symmetryError = 0;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined || y === undefined) continue;
    const reflected = partialSumAt(Math.PI - x, harmonics, coefficients);
    symmetryError = Math.max(symmetryError, Math.abs(reflected - y));
  }
  let energy = 0;
  for (const b of coefficients) energy += b * b;
  const target = params.amplitude;
  return {
    terms: harmonics.length,
    harmonics,
    coefficients,
    xs,
    ys,
    square,
    atHalfPi,
    overshoot: peak.y - target,
    peakX: peak.x,
    peakY: peak.y,
    symmetryError,
    energy,
    maxAbs,
    gibbsConstant: GIBBS_CONSTANT * target,
  };
}

function locateFirstPeak(harmonics: number[], coefficients: number[]): { x: number; y: number } {
  const highest = harmonics[harmonics.length - 1] ?? 1;
  const hi = Math.min(Math.PI * 0.5, (4 * Math.PI) / Math.max(1, highest));
  let bestX = hi;
  let bestY = partialSumAt(hi, harmonics, coefficients);
  const steps = 2400;
  for (let i = 1; i <= steps; i++) {
    const x = (hi * i) / steps;
    const y = partialSumAt(x, harmonics, coefficients);
    if (y > bestY) {
      bestY = y;
      bestX = x;
    }
  }
  return { x: bestX, y: bestY };
}
