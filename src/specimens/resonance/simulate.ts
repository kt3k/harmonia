import {
  angularMomentum,
  energyOf,
  integrateCentral,
  keplerInitial,
  keplerPeriod,
  keplerState,
  maxRelativeDrift,
  rungeLenz,
  type BodySample,
  type IntegratorName,
} from "../../core/integrate.js";

export type ResonanceParams = {
  eccentricity: number;
  /** Force magnitude ∝ r^{−α}. Inverse-square is 2. */
  forceExponent: number;
  /** 0 velocity Verlet, 1 explicit Euler. */
  integrator: number;
  stepsPerPeriod: number;
  periods: number;
  /** Fractional shift of the outer semi-major axis away from exact 3:2 resonance. */
  resonanceDetune: number;
};

export type ResonanceState = {
  gm: number;
  semiMajor: number;
  samples: BodySample[];
  diverged: boolean;
  dt: number;
  integrator: IntegratorName;
  period: number;
  energyDrift: number;
  angularDrift: number;
  rungeLenzDrift: number;
  /** |r(T) − r(0)| after one Kepler period, in units of a. */
  closureError: number;
  /** RMS position error against the analytic ellipse. Infinity when the force is not inverse-square. */
  analyticRms: number;
  /** Measured time between the first two periapses, divided by the Kepler period. */
  periodRatio: number;
  maxRadius: number;
  pair: ResonancePair;
};

export type ResonancePair = {
  a1: number;
  a2: number;
  n1: number;
  n2: number;
  p: number;
  q: number;
  superPeriod: number;
  samples: Array<{ t: number; x1: number; y1: number; x2: number; y2: number; xr: number; yr: number; sigma: number }>;
  sigmaDrift: number;
  relativeClosure: number;
};

const GM = 1;
const SEMI_MAJOR = 1;
const RESONANCE_P = 3;
const RESONANCE_Q = 2;

export function simulateResonance(params: ResonanceParams, _seed: number): ResonanceState {
  const gm = GM;
  const a = SEMI_MAJOR;
  const eccentricity = Math.min(0.8, Math.max(0, params.eccentricity));
  const exponent = params.forceExponent;
  const integrator: IntegratorName = Math.round(params.integrator) === 1 ? "euler" : "verlet";
  const stepsPer = Math.max(20, Math.round(params.stepsPerPeriod));
  const periods = Math.max(1, Math.round(params.periods));
  const period = keplerPeriod(a, gm);
  const dt = period / stepsPer;
  const steps = stepsPer * periods;
  const ic = keplerInitial(a, eccentricity, gm);
  const trajectory = integrateCentral({
    ic,
    gm,
    exponent,
    dt,
    steps,
    integrator,
    sampleStride: 1,
  });
  const energies: number[] = [];
  const angular: number[] = [];
  const lanz: number[] = [];
  let maxRadius = 0;
  const a0 = rungeLenz(icAsSample(ic), gm);
  for (const sample of trajectory.samples) {
    const r = Math.hypot(sample.x, sample.y);
    maxRadius = Math.max(maxRadius, r);
    energies.push(energyOf(sample, gm, exponent));
    angular.push(angularMomentum(sample));
    const vec = rungeLenz(sample, gm);
    lanz.push(Math.hypot(vec.x - a0.x, vec.y - a0.y));
  }
  const closureError = closureAfterPeriod(trajectory.samples, period, a);
  const analyticRms = rmsAgainstKepler(trajectory.samples, a, eccentricity, gm);
  return {
    gm,
    semiMajor: a,
    samples: trajectory.samples,
    diverged: trajectory.diverged || !Number.isFinite(maxRadius),
    dt,
    integrator,
    period,
    energyDrift: maxRelativeDrift(energies),
    angularDrift: maxRelativeDrift(angular),
    rungeLenzDrift: lanz.reduce((m, v) => Math.max(m, v), 0),
    closureError,
    analyticRms,
    periodRatio: measurePeriodRatio(trajectory.samples, period, a),
    maxRadius,
    pair: simulatePair(params.resonanceDetune),
  };
}

function icAsSample(ic: { x: number; y: number; vx: number; vy: number }): BodySample {
  return { t: 0, ...ic };
}

function closureAfterPeriod(samples: BodySample[], period: number, a: number): number {
  const sample = sampleNear(samples, period);
  const first = samples[0];
  if (!sample || !first) return Number.POSITIVE_INFINITY;
  return Math.hypot(sample.x - first.x, sample.y - first.y) / a;
}

function rmsAgainstKepler(samples: BodySample[], a: number, eccentricity: number, gm: number): number {
  if (samples.length === 0) return Number.POSITIVE_INFINITY;
  let acc = 0;
  let n = 0;
  const stride = Math.max(1, Math.floor(samples.length / 400));
  for (let i = 0; i < samples.length; i += stride) {
    const sample = samples[i];
    if (!sample) continue;
    const truth = keplerState(a, eccentricity, gm, sample.t);
    acc += (sample.x - truth.x) ** 2 + (sample.y - truth.y) ** 2;
    n += 1;
  }
  return Math.sqrt(acc / Math.max(1, n)) / a;
}

function measurePeriodRatio(samples: BodySample[], period: number, a: number): number {
  const first = samples[0];
  if (!first || samples.length < 10 || !(period > 0)) return Number.POSITIVE_INFINITY;
  const r0 = Math.hypot(first.x, first.y);
  let rMax = r0;
  for (const sample of samples) rMax = Math.max(rMax, Math.hypot(sample.x, sample.y));
  if (rMax - r0 < 0.02 * a) return angularPeriodRatio(samples, period);

  let seenApoapsis = false;
  for (let i = 1; i < samples.length - 1; i++) {
    const sample = samples[i];
    const prev = samples[i - 1];
    const next = samples[i + 1];
    if (!sample || !prev || !next) continue;
    const r = Math.hypot(sample.x, sample.y);
    if (r > a) seenApoapsis = true;
    if (!seenApoapsis) continue;
    const rp = Math.hypot(prev.x, prev.y);
    const rn = Math.hypot(next.x, next.y);
    if (r <= rp && r <= rn && r < a) return sample.t / period;
  }
  return Number.POSITIVE_INFINITY;
}

function angularPeriodRatio(samples: BodySample[], period: number): number {
  const first = samples[0];
  if (!first) return Number.POSITIVE_INFINITY;
  let prev = Math.atan2(first.y, first.x);
  let acc = 0;
  for (let i = 1; i < samples.length; i++) {
    const sample = samples[i];
    if (!sample) continue;
    const angle = Math.atan2(sample.y, sample.x);
    let d = angle - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    acc += d;
    prev = angle;
    if (acc >= 2 * Math.PI) return sample.t / period;
  }
  return Number.POSITIVE_INFINITY;
}

function sampleNear(samples: BodySample[], t: number): BodySample | undefined {
  if (samples.length === 0) return undefined;
  let best = samples[0];
  let bestD = Infinity;
  for (const sample of samples) {
    const d = Math.abs(sample.t - t);
    if (d < bestD) {
      bestD = d;
      best = sample;
    }
  }
  return best;
}

export function simulatePair(detune: number): ResonancePair {
  const gm = GM;
  const a1 = 1;
  const p = RESONANCE_P;
  const q = RESONANCE_Q;
  const n1 = Math.sqrt(gm / (a1 * a1 * a1));
  const n2Exact = (n1 * q) / p;
  const a2Exact = Math.cbrt(gm / (n2Exact * n2Exact));
  const a2 = a2Exact * (1 + detune);
  const n2 = Math.sqrt(gm / (a2 * a2 * a2));
  const superPeriod = (p * 2 * Math.PI) / n1;
  const count = 900;
  const samples: ResonancePair["samples"] = [];
  let sigmaDrift = 0;
  for (let i = 0; i <= count; i++) {
    const t = (superPeriod * i) / count;
    const l1 = n1 * t;
    const l2 = n2 * t;
    const x1 = a1 * Math.cos(l1);
    const y1 = a1 * Math.sin(l1);
    const x2 = a2 * Math.cos(l2);
    const y2 = a2 * Math.sin(l2);
    const sigma = q * l1 - p * l2;
    sigmaDrift = Math.max(sigmaDrift, Math.abs(sigma));
    samples.push({
      t,
      x1,
      y1,
      x2,
      y2,
      xr: x2 - x1,
      yr: y2 - y1,
      sigma,
    });
  }
  const first = samples[0];
  const last = samples[samples.length - 1];
  const relativeClosure =
    first && last ? Math.hypot(last.xr - first.xr, last.yr - first.yr) : Number.POSITIVE_INFINITY;
  return { a1, a2, n1, n2, p, q, superPeriod, samples, sigmaDrift, relativeClosure };
}

export function sampleTrajectory(samples: BodySample[], t: number): BodySample | undefined {
  if (samples.length === 0) return undefined;
  const last = samples[samples.length - 1];
  const first = samples[0];
  if (!last || !first) return undefined;
  const span = last.t - first.t;
  const wrapped = span > 0 ? first.t + positiveMod(t - first.t, span) : first.t;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const sample = samples[mid];
    if (!sample || sample.t < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const right = samples[lo];
  const left = samples[Math.max(0, lo - 1)];
  if (!right) return left;
  if (!left || left === right) return right;
  const u = left.t === right.t ? 0 : (wrapped - left.t) / (right.t - left.t);
  return {
    t: wrapped,
    x: left.x + (right.x - left.x) * u,
    y: left.y + (right.y - left.y) * u,
    vx: left.vx + (right.vx - left.vx) * u,
    vy: left.vy + (right.vy - left.vy) * u,
  };
}

function positiveMod(value: number, modulus: number): number {
  const m = value % modulus;
  return m < 0 ? m + modulus : m;
}
