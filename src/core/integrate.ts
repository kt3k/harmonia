/** Central-force dynamics. Unit mass. Acceleration −GM r / |r|^{α+1}. */

export type BodySample = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

export type IntegratorName = "verlet" | "euler";

export function acceleration(
  x: number,
  y: number,
  gm: number,
  exponent: number,
): { ax: number; ay: number } {
  const r2 = x * x + y * y;
  const r = Math.sqrt(r2);
  if (!(r > 1e-8)) return { ax: 0, ay: 0 };
  const mag = gm / Math.pow(r, exponent + 1);
  return { ax: -x * mag, ay: -y * mag };
}

/** Potential U such that F = −∇U for the central law of the given exponent. */
export function potential(r: number, gm: number, exponent: number): number {
  if (!(r > 0)) return Number.POSITIVE_INFINITY;
  if (Math.abs(exponent - 1) < 1e-9) return gm * Math.log(r);
  return -gm / ((exponent - 1) * Math.pow(r, exponent - 1));
}

export function energyOf(sample: BodySample, gm: number, exponent: number): number {
  const r = Math.hypot(sample.x, sample.y);
  const kinetic = 0.5 * (sample.vx * sample.vx + sample.vy * sample.vy);
  return kinetic + potential(r, gm, exponent);
}

export function angularMomentum(sample: BodySample): number {
  return sample.x * sample.vy - sample.y * sample.vx;
}

/**
 * Laplace–Runge–Lenz / eccentricity vector.
 * Conserved only for the inverse-square law (exponent = 2): A = (v × L) / GM − r̂.
 */
export function rungeLenz(sample: BodySample, gm: number): { x: number; y: number } {
  const r = Math.hypot(sample.x, sample.y);
  if (!(r > 0) || !(gm > 0)) return { x: NaN, y: NaN };
  const lz = angularMomentum(sample);
  return {
    x: (sample.vy * lz) / gm - sample.x / r,
    y: (-sample.vx * lz) / gm - sample.y / r,
  };
}

export type InitialCondition = {
  x: number;
  y: number;
  vx: number;
  vy: number;
};

/**
 * Keplerian ellipse, periapsis on +x, started at periapsis.
 * The vis-viva speed is the inverse-square value; other exponents keep the throw and change the force.
 */
export function keplerInitial(a: number, eccentricity: number, gm: number): InitialCondition {
  const e = eccentricity;
  const rp = a * (1 - e);
  const speed = Math.sqrt((gm * (1 + e)) / (a * (1 - e)));
  return { x: rp, y: 0, vx: 0, vy: speed };
}

export function keplerPeriod(a: number, gm: number): number {
  return 2 * Math.PI * Math.sqrt((a * a * a) / gm);
}

/** Analytic Kepler state at time t. Valid for exponent = 2 only. */
export function keplerState(a: number, eccentricity: number, gm: number, t: number): BodySample {
  const n = Math.sqrt(gm / (a * a * a));
  const M = n * t;
  const E = eccentricAnomaly(M, eccentricity);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const edot = n / (1 - eccentricity * cosE);
  return {
    t,
    x: a * (cosE - eccentricity),
    y: a * Math.sqrt(1 - eccentricity * eccentricity) * sinE,
    vx: -a * sinE * edot,
    vy: a * Math.sqrt(1 - eccentricity * eccentricity) * cosE * edot,
  };
}

export function eccentricAnomaly(meanAnomaly: number, eccentricity: number): number {
  const turns = Math.floor((meanAnomaly + Math.PI) / (2 * Math.PI));
  let M = meanAnomaly - turns * 2 * Math.PI;
  if (M > Math.PI) M -= 2 * Math.PI;
  let E = eccentricity < 0.8 ? M : Math.PI;
  for (let k = 0; k < 40; k++) {
    const f = E - eccentricity * Math.sin(E) - M;
    const fp = 1 - eccentricity * Math.cos(E);
    const d = f / fp;
    E -= d;
    if (Math.abs(d) < 1e-14) break;
  }
  return E + turns * 2 * Math.PI;
}

export type Trajectory = {
  samples: BodySample[];
  diverged: boolean;
  dt: number;
  integrator: IntegratorName;
};

export function integrateCentral(options: {
  ic: InitialCondition;
  gm: number;
  exponent: number;
  dt: number;
  steps: number;
  integrator: IntegratorName;
  sampleStride?: number;
}): Trajectory {
  const stride = options.sampleStride ?? 1;
  const samples: BodySample[] = [];
  let { x, y, vx, vy } = options.ic;
  let diverged = false;
  let ax: number;
  let ay: number;
  if (options.integrator === "verlet") {
    const a0 = acceleration(x, y, options.gm, options.exponent);
    ax = a0.ax;
    ay = a0.ay;
  } else {
    ax = 0;
    ay = 0;
  }

  for (let i = 0; i <= options.steps; i++) {
    if (i % stride === 0) {
      samples.push({ t: i * options.dt, x, y, vx, vy });
    }
    if (i === options.steps) break;
    const r = Math.hypot(x, y);
    if (!Number.isFinite(r) || r > 1e3 || r < 1e-6) {
      diverged = true;
      break;
    }
    if (options.integrator === "euler") {
      const a = acceleration(x, y, options.gm, options.exponent);
      const nx = x + vx * options.dt;
      const ny = y + vy * options.dt;
      const nvx = vx + a.ax * options.dt;
      const nvy = vy + a.ay * options.dt;
      x = nx;
      y = ny;
      vx = nvx;
      vy = nvy;
    } else {
      vx += ax * options.dt * 0.5;
      vy += ay * options.dt * 0.5;
      x += vx * options.dt;
      y += vy * options.dt;
      const a2 = acceleration(x, y, options.gm, options.exponent);
      vx += a2.ax * options.dt * 0.5;
      vy += a2.ay * options.dt * 0.5;
      ax = a2.ax;
      ay = a2.ay;
    }
  }
  return { samples, diverged, dt: options.dt, integrator: options.integrator };
}

export function maxRelativeDrift(values: number[]): number {
  const first = values[0];
  if (first === undefined || !Number.isFinite(first)) return Number.POSITIVE_INFINITY;
  const scale = Math.max(Math.abs(first), 1e-12);
  let max = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) return Number.POSITIVE_INFINITY;
    max = Math.max(max, Math.abs(value - first) / scale);
  }
  return max;
}
