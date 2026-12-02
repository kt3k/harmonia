import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import type { KeplerParams, KeplerState } from "./simulate.js";

export const keplerChecks: Array<CheckDef<KeplerParams, KeplerState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed retraces the orbit",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.samples.length === again.samples.length && state.areaSpread === again.areaSpread && state.visVivaError === again.visVivaError;
      return same
        ? pass(`seed=${seed} reproduces ${state.samples.length} samples`)
        : fail(
            "The same parameters and seed do not reproduce the orbit.",
            "Fix: A central-force orbit from a fixed throw is deterministic. eccentricity, forceExponent, integrator, and tangential determine it.",
          );
    },
  },
  {
    id: "angular-momentum",
    kind: "conservation",
    title: "A central force conserves angular momentum",
    law: "L = x v_y − y v_x",
    run: ({ params, state }) => {
      if (state.diverged) {
        return fail(
          "The body left the neighborhood of the sun, so L is not conserved on the record.",
          "Fix: Set forceExponent to 2, integrator to 0, and tangential to 0. The throw is the inverse-square vis-viva speed on the ellipse of semi-major axis 1.",
        );
      }
      return state.angularDrift < 2e-4
        ? pass(`|ΔL|/|L| = ${formatSci(state.angularDrift, 2)}`)
        : fail(
            `Angular momentum drifts by a fraction ${formatSci(state.angularDrift, 3)}.`,
            `Fix: Set tangential to 0 and integrator to 0. Any central acceleration keeps L = x v_y − y v_x. A sideways push tangential = ${params.tangential}, or explicit Euler (integrator = ${params.integrator}), does not.`,
          );
    },
  },
  {
    id: "equal-areas",
    kind: "conservation",
    title: "Equal times sweep equal areas",
    law: "dA/dt = L/2",
    run: ({ params, state }) => {
      if (state.sliceAreas.length < 8 || !Number.isFinite(state.areaSpread)) {
        return fail(
          "The sectors could not be measured.",
          "Fix: Set integrator to 0, tangential to 0, and stepsPerPeriod to 960. Eight equal durations should then have one common area.",
        );
      }
      return state.areaSpread < 2e-3
        ? pass(`sector scatter ${formatSci(state.areaSpread, 2)}`)
        : fail(
            `The eight sectors differ by a fraction ${formatSci(state.areaSpread, 3)}.`,
            `Fix: Set tangential to 0 and integrator to 0. Equal areas are dA/dt = L/2, and they hold for every central force. tangential = ${params.tangential} is a sideways push, and integrator = ${params.integrator} is explicit Euler. forceExponent may stay at 2.`,
          );
    },
  },
  {
    id: "kepler-sector",
    kind: "accuracy",
    title: "On the Kepler ellipse the sector equals π a b / 8",
    law: "A = π a b / T · Δt,   b = a √(1 − e²)",
    run: ({ params, state }) => {
      if (Math.abs(params.forceExponent - 2) > 1e-6) {
        return fail(
          `The mean sector ${formatSci(state.meanSlice, 4)} is not the elliptical value ${formatSci(state.keplerSlice, 4)}.`,
          `Fix: Set forceExponent to 2. Equal areas survive any central force, but the sector of the ellipse is π a b / 8 only for the inverse square, with b = √(1−e²). forceExponent is ${params.forceExponent}.`,
        );
      }
      if (Math.abs(params.tangential) > 1e-8) {
        return fail(
          "A sideways push leaves the elliptical sector.",
          `Fix: Set tangential to 0. The area π a √(1−e²) / 8 is the Kepler sector. tangential is ${params.tangential}.`,
        );
      }
      const err = Math.abs(state.meanSlice - state.keplerSlice) / state.keplerSlice;
      return err < 2e-3
        ? pass(`sector ${formatSci(state.meanSlice, 4)} against ${formatSci(state.keplerSlice, 4)}`)
        : fail(
            `The mean sector ${formatSci(state.meanSlice, 4)} misses πab/8 = ${formatSci(state.keplerSlice, 4)}.`,
            `Fix: Set integrator to 0 and stepsPerPeriod to 960. With GM = 1 and a = 1 the period is 2π, and each of eight equal times sweeps π √(1−e²) / 8. integrator is ${params.integrator}.`,
          );
    },
  },
  {
    id: "energy-conservation",
    kind: "conservation",
    title: "The mechanical energy of the central force is conserved",
    law: "H = |v|²/2 + U(r)",
    run: ({ params, state }) => {
      if (state.diverged) {
        return fail(
          "The orbit diverged before the energy could be followed.",
          "Fix: Set forceExponent to 2, tangential to 0, and integrator to 0.",
        );
      }
      return state.energyDrift < 2e-3
        ? pass(`|ΔH|/|H| = ${formatSci(state.energyDrift, 2)}`)
        : fail(
            `The energy drifts by a fraction ${formatSci(state.energyDrift, 3)}.`,
            `Fix: Set integrator to 0 and tangential to 0. Velocity Verlet conserves H = |v|²/2 − GM/((α−1) r^{α−1}) for a central force of exponent α = forceExponent. Explicit Euler drains it, and a tangential push does work. integrator is ${params.integrator}, tangential is ${params.tangential}.`,
          );
    },
  },
  {
    id: "vis-viva",
    kind: "accuracy",
    title: "Speed on the ellipse is the vis-viva speed",
    law: "v² = GM (2/r − 1/a)",
    run: ({ params, state }) => {
      if (Math.abs(params.forceExponent - 2) > 1e-6) {
        return fail(
          `Vis-viva is missed by ${formatSci(state.visVivaError, 3)}.`,
          `Fix: Set forceExponent to 2. v² = GM (2/r − 1/a) is the energy integral of the inverse square, with GM = 1 and a = 1. forceExponent is ${params.forceExponent}. Equal areas do not need this; vis-viva does.`,
        );
      }
      if (state.diverged) {
        return fail(
          "The body left the ellipse.",
          "Fix: Set tangential to 0 and integrator to 0 so the throw stays on the Kepler ellipse.",
        );
      }
      return state.visVivaError < 5e-3
        ? pass(`max |v² − GM(2/r − 1/a)| = ${formatSci(state.visVivaError, 2)}`)
        : fail(
            `Vis-viva is missed by ${formatSci(state.visVivaError, 3)}.`,
            `Fix: Set tangential to 0 and integrator to 0. The vis-viva speed belongs to the inverse-square ellipse. tangential is ${params.tangential}, integrator is ${params.integrator}.`,
          );
    },
  },
  {
    id: "orbit-closure",
    kind: "symmetry",
    title: "The inverse-square orbit closes after one period",
    law: "|r(T) − r(0)| = 0,   T = 2π √(a³/GM)",
    run: ({ params, state }) => {
      if (Math.abs(params.forceExponent - 2) > 1e-6) {
        return fail(
          `The orbit misses its start by ${formatFixed(state.closureError, 4)} semi-major axes.`,
          `Fix: Set forceExponent to 2. Only the inverse square closes this throw after T = 2π. forceExponent is ${params.forceExponent}. Angular momentum, and so equal areas, can still hold.`,
        );
      }
      return state.closureError < 5e-3
        ? pass(`closure error ${formatSci(state.closureError, 2)}`)
        : fail(
            `The orbit misses its start by ${formatFixed(state.closureError, 4)} semi-major axes.`,
            `Fix: Set integrator to 0 and tangential to 0. With GM = 1 and a = 1 the Keplerian period is 2π, and velocity Verlet returns the body to periapsis. integrator is ${params.integrator}, tangential is ${params.tangential}.`,
          );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The body stays finite",
    law: "the samples stay near the sun",
    run: ({ state }) => {
      const bad = state.diverged || state.samples.some((sample) => !Number.isFinite(sample.x) || !Number.isFinite(sample.y));
      return bad
        ? fail(
            "A sample left the finite plane.",
            "Fix: Set forceExponent to 2, tangential to 0, and integrator to 0. The vis-viva throw on the ellipse of semi-major axis 1 then stays bounded.",
          )
        : pass(`${state.samples.length} samples are finite`);
    },
  },
];
