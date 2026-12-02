export type TwoSlitParams = {
  /** Slit separation d, in wavelengths. */
  slitSeparation: number;
  /** Slit width a, in wavelengths. */
  slitWidth: number;
  /** Relative phase between the slits, in degrees. */
  slitPhaseDeg: number;
  /** 0 point sources, 1 include the single-slit envelope. */
  envelope: number;
  /** Coefficient of the geometric path. The two-slit law uses 1. */
  pathFactor: number;
};

export type TwoSlitState = {
  s: number[];
  intensity: number[];
  sMax: number;
  central: number;
  predictedSpacing: number;
  measuredSpacing: number;
  firstDark: number;
  firstBright: number;
  envelopeZero: number;
  symmetryError: number;
  peakBound: number;
};

export function sinc(u: number): number {
  if (Math.abs(u) < 1e-10) return 1;
  return Math.sin(u) / u;
}

/** Intensity actually drawn. pathFactor and the envelope switch live here. */
export function twoSlitIntensity(s: number, params: TwoSlitParams): number {
  const phase = (params.slitPhaseDeg * Math.PI) / 180;
  const fringe = Math.cos(Math.PI * params.slitSeparation * params.pathFactor * s + phase / 2) ** 2;
  const env = Math.round(params.envelope) === 0 ? 1 : sinc(Math.PI * params.slitWidth * s) ** 2;
  return fringe * env;
}

/**
 * The geometric law, with κ = 1, slits in phase, and the single-slit factor kept.
 * I(s) = cos²(π d s) sinc²(π a s), where s = x / (λ L).
 */
export function twoSlitLaw(s: number, separation: number, width: number): number {
  return Math.cos(Math.PI * separation * s) ** 2 * sinc(Math.PI * width * s) ** 2;
}

export function interpolate(xs: number[], ys: number[], x: number): number {
  const n = xs.length;
  if (n === 0) return Number.NaN;
  const first = xs[0] ?? x;
  const last = xs[n - 1] ?? x;
  if (x <= first) return ys[0] ?? 0;
  if (x >= last) return ys[n - 1] ?? 0;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((xs[mid] ?? 0) < x) lo = mid;
    else hi = mid;
  }
  const x0 = xs[lo] ?? x;
  const x1 = xs[hi] ?? x;
  const y0 = ys[lo] ?? 0;
  const y1 = ys[hi] ?? 0;
  if (x1 === x0) return y0;
  return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
}

export function simulateTwoSlit(params: TwoSlitParams, _seed: number): TwoSlitState {
  const separation = Math.max(1, params.slitSeparation);
  const width = Math.max(0.4, params.slitWidth);
  const sMax = 2.2;
  const count = 1601;
  const s: number[] = [];
  const intensity: number[] = [];
  const drawn: TwoSlitParams = { ...params, slitSeparation: separation, slitWidth: width };
  let peak = 0;
  let floor = 0;
  for (let i = 0; i < count; i++) {
    const coord = -sMax + (2 * sMax * i) / (count - 1);
    const value = twoSlitIntensity(coord, drawn);
    s.push(coord);
    intensity.push(value);
    peak = Math.max(peak, value);
    floor = Math.min(floor, value);
  }
  const minima: number[] = [];
  for (let i = 1; i < count - 1; i++) {
    const y0 = intensity[i - 1] ?? 0;
    const y1 = intensity[i] ?? 0;
    const y2 = intensity[i + 1] ?? 0;
    const x1 = s[i] ?? 0;
    if (x1 > 0.004 && y1 <= y0 && y1 < y2 && y1 < 0.12) minima.push(x1);
  }
  const measuredSpacing = minima.length >= 2 ? (minima[1] ?? 0) - (minima[0] ?? 0) : Number.NaN;
  let symmetryError = 0;
  for (let i = 0; i < count; i++) {
    const coord = s[i] ?? 0;
    const value = intensity[i] ?? 0;
    symmetryError = Math.max(symmetryError, Math.abs(value - interpolate(s, intensity, -coord)));
  }
  return {
    s,
    intensity,
    sMax,
    central: interpolate(s, intensity, 0),
    predictedSpacing: 1 / separation,
    measuredSpacing,
    firstDark: interpolate(s, intensity, 0.5 / separation),
    firstBright: interpolate(s, intensity, 1 / separation),
    envelopeZero: interpolate(s, intensity, 1 / width) + interpolate(s, intensity, 2 / width),
    symmetryError,
    peakBound: Math.max(peak - 1, -floor),
  };
}
