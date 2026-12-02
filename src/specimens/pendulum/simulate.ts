export type PendulumParams = {
  thetaDeg: number;
  omega: number;
  /** 0 restores with −sin θ. 1 uses the small-angle law −θ. */
  forceLaw: number;
  /** 0 velocity Verlet, 1 explicit Euler. */
  integrator: number;
  stepsPerCycle: number;
};

export type PendulumSample = {
  t: number;
  theta: number;
  omega: number;
};

export type PendulumState = {
  samples: PendulumSample[];
  portrait: PendulumSample[][];
  separatrix: PendulumSample[];
  energy0: number;
  energyDrift: number;
  measuredPeriod: number;
  expectedPeriod: number;
  thetaMax: number;
  circulates: boolean;
  diverged: boolean;
  linear: boolean;
  duration: number;
};

const DURATION = 22;

export function ellipticK(k: number): number {
  const modulus = Math.min(0.999999, Math.abs(k));
  let a = 1;
  let g = Math.sqrt(Math.max(0, 1 - modulus * modulus));
  for (let i = 0; i < 40; i++) {
    const nextA = 0.5 * (a + g);
    const nextG = Math.sqrt(a * g);
    a = nextA;
    g = nextG;
    if (Math.abs(a - g) < 1e-15) break;
  }
  return Math.PI / (2 * a);
}

export function pendulumEnergy(theta: number, omega: number): number {
  return 0.5 * omega * omega - Math.cos(theta);
}

export function librationPeriod(energy: number): number {
  const cosine = Math.min(1, Math.max(-1, -energy));
  const thetaMax = Math.acos(cosine);
  return 4 * ellipticK(Math.sin(thetaMax / 2));
}

function acceleration(theta: number, linear: boolean): number {
  return linear ? -theta : -Math.sin(theta);
}

function integrate(
  theta: number,
  omega: number,
  dt: number,
  steps: number,
  linear: boolean,
  euler: boolean,
  stride: number,
): { samples: PendulumSample[]; diverged: boolean } {
  const samples: PendulumSample[] = [];
  let diverged = false;
  for (let i = 0; i <= steps; i++) {
    if (i % stride === 0) samples.push({ t: i * dt, theta, omega });
    if (i === steps) break;
    if (!Number.isFinite(theta) || !Number.isFinite(omega) || Math.abs(omega) > 80) {
      diverged = true;
      break;
    }
    if (euler) {
      const a = acceleration(theta, linear);
      theta += dt * omega;
      omega += dt * a;
    } else {
      const a1 = acceleration(theta, linear);
      const mid = omega + 0.5 * dt * a1;
      theta += dt * mid;
      const a2 = acceleration(theta, linear);
      omega = mid + 0.5 * dt * a2;
    }
  }
  return { samples, diverged };
}

export function simulatePendulum(params: PendulumParams, _seed: number): PendulumState {
  const linear = Math.round(params.forceLaw) === 1;
  const euler = Math.round(params.integrator) === 1;
  const stepsPerCycle = Math.max(80, Math.round(params.stepsPerCycle));
  const dt = (2 * Math.PI) / stepsPerCycle;
  const steps = Math.round(DURATION / dt);
  const stride = Math.max(1, Math.round(stepsPerCycle / 240));
  const theta0 = (params.thetaDeg * Math.PI) / 180;
  const omega0 = params.omega;
  const highlight = integrate(theta0, omega0, dt, steps, linear, euler, stride);
  const energy0 = pendulumEnergy(theta0, omega0);
  let energyDrift = 0;
  for (const sample of highlight.samples) {
    energyDrift = Math.max(energyDrift, Math.abs(pendulumEnergy(sample.theta, sample.omega) - energy0));
  }
  const portraitIcs: Array<[number, number]> = [
    [15, 0],
    [40, 0],
    [90, 0],
    [125, 0],
    [0, 1.55],
    [0, 2.25],
    [0, -1.55],
    [0, -2.25],
  ];
  const portrait = portraitIcs.map(([deg, speed]) => {
    return integrate((deg * Math.PI) / 180, speed, dt, steps, linear, euler, stride * 2).samples;
  });
  const separatrix: PendulumSample[] = [];
  for (let i = 0; i <= 280; i++) {
    const theta = -Math.PI + (2 * Math.PI * i) / 280;
    const speed = 2 * Math.cos(theta / 2);
    separatrix.push({ t: theta, theta, omega: speed });
    separatrix.push({ t: theta, theta, omega: -speed });
  }
  const measuredPeriod = measurePeriod(highlight.samples, theta0, omega0);
  const circulates = energy0 > 1 && Math.abs(lastTheta(highlight.samples) - theta0) > Math.PI;
  return {
    samples: highlight.samples,
    portrait,
    separatrix,
    energy0,
    energyDrift,
    measuredPeriod,
    expectedPeriod: energy0 < 1 ? librationPeriod(energy0) : Number.NaN,
    thetaMax: Math.acos(Math.min(1, Math.max(-1, -energy0))),
    circulates,
    diverged: highlight.diverged,
    linear,
    duration: DURATION,
  };
}

function lastTheta(samples: PendulumSample[]): number {
  return samples[samples.length - 1]?.theta ?? 0;
}

function measurePeriod(samples: PendulumSample[], theta0: number, omega0: number): number {
  if (samples.length < 4) return Number.NaN;
  if (Math.abs(omega0) < 1e-8 && theta0 > 0.02) {
    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1];
      const curr = samples[i];
      if (!prev || !curr) continue;
      if (prev.theta > 0 && curr.theta <= 0) {
        const span = prev.theta - curr.theta;
        const frac = span === 0 ? 0 : prev.theta / span;
        const t = prev.t + frac * (curr.t - prev.t);
        return 4 * t;
      }
    }
  }
  const periodGuess = 1;
  for (let i = 1; i < samples.length; i++) {
    const sample = samples[i];
    if (!sample || sample.t < periodGuess) continue;
    if (Math.abs(sample.theta - theta0) < 0.04 && Math.abs(sample.omega - omega0) < 0.04 && sample.omega * omega0 >= 0) {
      return sample.t;
    }
  }
  return Number.NaN;
}
