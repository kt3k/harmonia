import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import {
  ellipticK,
  librationPeriod,
  pendulumEnergy,
  type PendulumParams,
  type PendulumState,
} from "./simulate.js";

export const pendulumChecks: Array<CheckDef<PendulumParams, PendulumState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed retraces the swing",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.samples.length === again.samples.length && state.energyDrift === again.energyDrift && state.measuredPeriod === again.measuredPeriod;
      return same
        ? pass(`seed=${seed} reproduces ${state.samples.length} samples`)
        : fail(
            "The same parameters and seed do not reproduce the swing.",
            "Fix: θ'' = −sin θ is deterministic. Do not integrate it from a random source or from the clock.",
          );
    },
  },
  {
    id: "energy-conservation",
    kind: "conservation",
    title: "The nonlinear energy is conserved",
    law: "E = ½ θ̇² − cos θ",
    run: ({ params, state }) => {
      if (state.linear) {
        return fail(
          `E drifts by ${formatSci(state.energyDrift, 3)} under the linear law.`,
          "Fix: Set forceLaw to 0. The torque is −sin θ, and the energy ½θ̇² − cos θ is conserved for that torque. forceLaw = 1 replaces the torque by −θ, which conserves ½θ̇² + ½θ² instead.",
        );
      }
      if (state.diverged || !Number.isFinite(state.energyDrift)) {
        return fail(
          "The swing did not stay finite, so the energy is not conserved.",
          "Fix: Set integrator to 0 (velocity Verlet) and stepsPerCycle to at least 400. Explicit Euler drains E = ½θ̇² − cos θ.",
        );
      }
      return state.energyDrift < 2e-4
        ? pass(`|ΔE| = ${formatSci(state.energyDrift, 2)}`)
        : fail(
            `E drifts by ${formatSci(state.energyDrift, 3)}.`,
            `Fix: Set integrator to 0. Velocity Verlet keeps E = ½θ̇² − cos θ. Explicit Euler (integrator = 1) drains it. stepsPerCycle is ${params.stepsPerCycle}.`,
          );
    },
  },
  {
    id: "elliptic-period",
    kind: "accuracy",
    title: "The libration period is an elliptic integral",
    law: "T = 4 K(sin(θmax / 2))",
    run: ({ params, state }) => {
      if (state.linear) {
        return fail(
          "The small-angle clock does not follow the elliptic period.",
          `Fix: Set forceLaw to 0. For θ'' = −sin θ, released from rest, T = 4 K(sin(θmax/2)), with K the complete elliptic integral. The law θ'' = −θ keeps T = 2π at every amplitude. thetaDeg is ${params.thetaDeg}.`,
        );
      }
      if (state.energy0 >= 0.999) {
        return state.circulates
          ? pass("above the separatrix the mass goes over the top")
          : fail(
              "The energy is above the separatrix, but the angle does not circulate.",
              "Fix: Set forceLaw to 0 and integrator to 0. For E = ½θ̇² − cos θ > 1 the pendulum rotates, with θ advancing without bound. The separatrix itself is E = 1.",
            );
      }
      const expected = librationPeriod(state.energy0);
      const measured = state.measuredPeriod;
      if (!Number.isFinite(measured) || !Number.isFinite(expected)) {
        return fail(
          "The period could not be read from the swing.",
          "Fix: Set omega to 0 and thetaDeg below 160, with integrator = 0 and forceLaw = 0. The period is then the time from rest down through the bottom and back, T = 4 K(sin(θmax/2)).",
        );
      }
      const err = Math.abs(measured - expected) / expected;
      return err < 8e-3
        ? pass(`T = ${formatFixed(measured, 4)} against 4K = ${formatFixed(expected, 4)}`)
        : fail(
            `The measured period ${formatFixed(measured, 4)} misses 4K = ${formatFixed(expected, 4)}.`,
            `Fix: Set integrator to 0 and stepsPerCycle to at least 400. The period of θ'' = −sin θ is 4 K(sin(θmax/2)), and K is computed from the arithmetic-geometric mean. integrator=${params.integrator}.`,
          );
    },
  },
  {
    id: "small-angle-limit",
    kind: "accuracy",
    title: "A small swing has the simple period",
    law: "K(k) → π/2 as k → 0, so T → 2π",
    run: ({ state }) => {
      const period = 4 * ellipticK(0);
      const err = Math.abs(period - 2 * Math.PI);
      if (!(err < 1e-9)) {
        return fail(
          `4 K(0) = ${formatFixed(period, 6)}, not 2π.`,
          "Fix: K(0) = π/2 by the arithmetic-geometric mean of 1 and 1, so the small-angle period is 2π when g/L = 1.",
        );
      }
      if (state.linear) return pass("the linear law is the small-angle limit itself");
      const smallEnergy = pendulumEnergy((8 * Math.PI) / 180, 0);
      const smallPeriod = librationPeriod(smallEnergy);
      const relative = Math.abs(smallPeriod - 2 * Math.PI) / (2 * Math.PI);
      return relative < 2e-3
        ? pass(`an 8° swing differs from 2π by ${(relative * 100).toFixed(3)}%`)
        : fail(
            `An 8° swing has period ${formatFixed(smallPeriod, 4)}, too far from 2π.`,
            "Fix: Keep forceLaw at 0. For a small amplitude, sin θ ≈ θ and T = 4 K(sin(θmax/2)) approaches 2π.",
          );
    },
  },
  {
    id: "separatrix",
    kind: "identity",
    title: "The separatrix is the energy of the saddle",
    law: "θ̇ = ±2 cos(θ/2)  ⇒  E = 1",
    run: ({ state }) => {
      let worst = 0;
      for (const sample of state.separatrix) {
        const energy = pendulumEnergy(sample.theta, sample.omega);
        const speed = 2 * Math.cos(sample.theta / 2);
        worst = Math.max(worst, Math.abs(energy - 1), Math.abs(Math.abs(sample.omega) - Math.abs(speed)));
      }
      return worst < 1e-9
        ? pass(`separatrix |E − 1| = ${formatSci(worst, 2)}`)
        : fail(
            `The separatrix leaves E = 1 by ${formatSci(worst, 3)}.`,
            "Fix: On E = ½θ̇² − cos θ = 1 the speed is θ̇ = ±√(2+2 cos θ) = ±2 cos(θ/2). That curve is the boundary between libration and rotation.",
          );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The swing stays finite",
    law: "θ and θ̇ stay finite",
    run: ({ state }) => {
      const bad = state.diverged || state.samples.some((sample) => !Number.isFinite(sample.theta) || !Number.isFinite(sample.omega));
      return bad
        ? fail(
            "The integration left the finite plane.",
            "Fix: Set integrator to 0 and stepsPerCycle to at least 400. θ'' = −sin θ with velocity Verlet stays on its energy curve.",
          )
        : pass(`${state.samples.length} samples are finite`);
    },
  },
];
