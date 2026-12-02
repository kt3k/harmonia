import {
  acceleration,
  angularMomentum,
  energyOf,
  keplerInitial,
  keplerPeriod,
  type BodySample,
} from "../../core/integrate.js";

export type KeplerParams = {
  eccentricity: number;
  /** Force magnitude ∝ r^{−α}. Inverse-square is 2. */
  forceExponent: number;
  /** 0 velocity Verlet, 1 explicit Euler. */
  integrator: number;
  /** Acceleration perpendicular to the radius. A central force has none. */
  tangential: number;
  stepsPerPeriod: number;
};

export type KeplerState = {
  samples: BodySample[];
  gm: number;
  semiMajor: number;
  period: number;
  eccentricity: number;
  sliceAreas: number[];
  areaSpread: number;
  meanSlice: number;
  keplerSlice: number;
  energyDrift: number;
  angularDrift: number;
  visVivaError: number;
  closureError: number;
  diverged: boolean;
  exponent: number;
};

const GM = 1;
const SEMI_MAJOR = 1;
const SLICES = 8;

export function simulateKepler(params: KeplerParams, _seed: number): KeplerState {
  const gm = GM;
  const a = SEMI_MAJOR;
  const eccentricity = Math.min(0.85, Math.max(0, params.eccentricity));
  const exponent = params.forceExponent;
  const euler = Math.round(params.integrator) === 1;
  const stepsPer = Math.max(SLICES, Math.round(params.stepsPerPeriod / SLICES) * SLICES);
  const period = keplerPeriod(a, gm);
  const dt = period / stepsPer;
  const ic = keplerInitial(a, eccentricity, gm);
  const integrated = integrate({
    ic,
    gm,
    exponent,
    dt,
    steps: stepsPer,
    euler,
    tangential: params.tangential,
  });
  const samples = integrated.samples;
  const sliceAreas = sliceAreasOf(samples, SLICES);
  const meanSlice = average(sliceAreas);
  const areaSpread = meanSlice > 0 ? Math.max(...sliceAreas.map((area) => Math.abs(area - meanSlice))) / meanSlice : Infinity;
  const b = Math.sqrt(Math.max(0, 1 - eccentricity * eccentricity));
  const energies = samples.map((sample) => energyOf(sample, gm, exponent));
  const momenta = samples.map((sample) => angularMomentum(sample));
  let visVivaError = 0;
  for (const sample of samples) {
    const r = Math.hypot(sample.x, sample.y);
    if (!(r > 0)) {
      visVivaError = Infinity;
      break;
    }
    const speed2 = sample.vx * sample.vx + sample.vy * sample.vy;
    visVivaError = Math.max(visVivaError, Math.abs(speed2 - gm * (2 / r - 1 / a)));
  }
  const end = samples[samples.length - 1];
  const start = samples[0];
  const closureError = end && start ? Math.hypot(end.x - start.x, end.y - start.y) / a : Infinity;
  return {
    samples,
    gm,
    semiMajor: a,
    period,
    eccentricity,
    sliceAreas,
    areaSpread,
    meanSlice,
    keplerSlice: (Math.PI * a * b) / SLICES,
    energyDrift: relativeDrift(energies),
    angularDrift: relativeDrift(momenta),
    visVivaError,
    closureError,
    diverged: integrated.diverged,
    exponent,
  };
}

function integrate(options: {
  ic: { x: number; y: number; vx: number; vy: number };
  gm: number;
  exponent: number;
  dt: number;
  steps: number;
  euler: boolean;
  tangential: number;
}): { samples: BodySample[]; diverged: boolean } {
  let { x, y, vx, vy } = options.ic;
  const samples: BodySample[] = [];
  let diverged = false;
  let ax = 0;
  let ay = 0;
  if (!options.euler) {
    const a0 = accel(x, y, options.gm, options.exponent, options.tangential);
    ax = a0.ax;
    ay = a0.ay;
  }
  for (let i = 0; i <= options.steps; i++) {
    samples.push({ t: i * options.dt, x, y, vx, vy });
    if (i === options.steps) break;
    const r = Math.hypot(x, y);
    if (!Number.isFinite(r) || r > 40 || r < 1e-6) {
      diverged = true;
      break;
    }
    if (options.euler) {
      const a = accel(x, y, options.gm, options.exponent, options.tangential);
      x += vx * options.dt;
      y += vy * options.dt;
      vx += a.ax * options.dt;
      vy += a.ay * options.dt;
    } else {
      vx += ax * options.dt * 0.5;
      vy += ay * options.dt * 0.5;
      x += vx * options.dt;
      y += vy * options.dt;
      const a2 = accel(x, y, options.gm, options.exponent, options.tangential);
      vx += a2.ax * options.dt * 0.5;
      vy += a2.ay * options.dt * 0.5;
      ax = a2.ax;
      ay = a2.ay;
    }
  }
  return { samples, diverged };
}

function accel(x: number, y: number, gm: number, exponent: number, tangential: number): { ax: number; ay: number } {
  const central = acceleration(x, y, gm, exponent);
  const r = Math.hypot(x, y);
  if (!(r > 1e-8) || tangential === 0) return central;
  return { ax: central.ax - (tangential * y) / r, ay: central.ay + (tangential * x) / r };
}

export function sliceAreasOf(samples: BodySample[], slices: number): number[] {
  if (samples.length < slices + 1) return [];
  const intervals = samples.length - 1;
  const chunk = Math.floor(intervals / slices);
  if (chunk < 1) return [];
  const areas: number[] = [];
  for (let s = 0; s < slices; s++) {
    const start = s * chunk;
    const end = start + chunk;
    let acc = 0;
    for (let i = start; i < end; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      if (!a || !b) continue;
      acc += a.x * b.y - b.x * a.y;
    }
    areas.push(Math.abs(acc) / 2);
  }
  return areas;
}

function average(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function relativeDrift(values: number[]): number {
  const first = values[0];
  if (first === undefined || !Number.isFinite(first)) return Number.POSITIVE_INFINITY;
  const scale = Math.max(Math.abs(first), 1e-9);
  let max = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) return Number.POSITIVE_INFINITY;
    max = Math.max(max, Math.abs(value - first) / scale);
  }
  return max;
}
