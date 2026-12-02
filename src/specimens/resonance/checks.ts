import { fail, pass } from "../../core/outcome.js";
import { formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import type { ResonanceParams, ResonanceState } from "./simulate.js";

const hamiltonian = "H = |v|²/2 − GM/((α−1) r^{α−1})";

function integratorName(params: ResonanceParams): string {
  return Math.round(params.integrator) === 1 ? "euler" : "verlet";
}

export const resonanceChecks: Array<CheckDef<ResonanceParams, ResonanceState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same initial conditions yield the same trajectory",
    law: "The integration is a deterministic map and carries no seed",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed) as ResonanceState;
      const a = state.samples[state.samples.length - 1];
      const b = again.samples[again.samples.length - 1];
      const same =
        a !== undefined &&
        b !== undefined &&
        a.x === b.x &&
        a.y === b.y &&
        state.energyDrift === again.energyDrift &&
        state.pair.sigmaDrift === again.pair.sigmaDrift;
      return same
        ? pass(`The endpoint (${formatSci(a.x, 4)}, ${formatSci(a.y, 4)}) matches a second run`)
        : fail(
            "The same parameters do not reproduce the trajectory.",
            "Fix: Do not put a random source, or an ambiguous variable step, into the central-force integration. The initial conditions are periapsis at x=a(1−e), v=√(GM(1+e)/(a(1−e))).",
          );
    },
  },
  {
    id: "energy-conservation",
    kind: "conservation",
    title: "The Hamiltonian is conserved",
    law: hamiltonian,
    run: ({ params, state }) => {
      if (state.diverged || !Number.isFinite(state.energyDrift)) {
        return fail(
          "The orbit diverged before the energy could be measured.",
          `Fix: The time evolution has diverged. forceExponent=${params.forceExponent}, integrator=${integratorName(params)}, stepsPerPeriod=${Math.round(params.stepsPerPeriod)}. The acceleration is a=−GM r/|r|^{α+1}. Return to α=2, integrator=0 (velocity Verlet), and stepsPerPeriod≥1000.`,
        );
      }
      if (state.energyDrift <= 2e-4) {
        return pass(`|ΔH|/|H| = ${formatSci(state.energyDrift, 2)}`);
      }
      if (Math.round(params.integrator) === 1) {
        return fail(
          `The relative energy error ${formatSci(state.energyDrift, 3)} has passed the tolerance 2×10⁻⁴.`,
          `Fix: integrator=1 is the explicit Euler method, and it does not conserve the Hamiltonian ${hamiltonian}. Set integrator=0 (velocity Verlet). The measured relative drift is ${formatSci(state.energyDrift, 3)}.`,
        );
      }
      return fail(
        `Relative energy error ${formatSci(state.energyDrift, 3)}.`,
        `Fix: At stepsPerPeriod=${Math.round(params.stepsPerPeriod)} the step is too coarse, and the relative error in ${hamiltonian} is ${formatSci(state.energyDrift, 3)}. Set stepsPerPeriod to 1000 or more, and integrator=0.`,
      );
    },
  },
  {
    id: "angular-momentum",
    kind: "conservation",
    title: "Angular momentum is conserved",
    law: "L = x v_y − y v_x",
    run: ({ params, state }) => {
      if (state.angularDrift <= 1e-6) return pass(`|ΔL|/|L| = ${formatSci(state.angularDrift, 2)}`);
      return fail(
        `Relative error in angular momentum ${formatSci(state.angularDrift, 3)}.`,
        `Fix: The central force a=−GM r/|r|^{α+1} conserves the angular momentum L=x v_y−y v_x, but the discretization of integrator=${integratorName(params)} breaks it (relative error ${formatSci(state.angularDrift, 3)}). Set integrator=0 (velocity Verlet).`,
      );
    },
  },
  {
    id: "runge-lenz",
    kind: "symmetry",
    title: "The Runge–Lenz vector holds periapsis",
    law: "A = (v × L) / GM − r̂ is conserved at α = 2",
    run: ({ params, state }) => {
      const drift = state.rungeLenzDrift;
      if (Math.abs(params.forceExponent - 2) > 1e-9) {
        return fail(
          `|ΔA| = ${formatSci(drift, 3)}. The force exponent is ${params.forceExponent}.`,
          `Fix: At forceExponent=${params.forceExponent} the acceleration a=−GM r/|r|^{α+1} is not the inverse-square law a=−GM r/|r|^3. The Runge–Lenz vector A=(v×L)/GM−r̂ is conserved only at forceExponent=2. Measured |ΔA|=${formatSci(drift, 3)}.`,
        );
      }
      if (drift <= 1e-3) return pass(`|ΔA| = ${formatSci(drift, 2)}`);
      return fail(
        `|ΔA| = ${formatSci(drift, 3)} has passed the tolerance 10⁻³.`,
        `Fix: The drift of A=(v×L)/GM−r̂ is ${formatSci(drift, 3)}. integrator=${integratorName(params)}, stepsPerPeriod=${Math.round(params.stepsPerPeriod)}. Use velocity Verlet (integrator=0) at forceExponent=2 with stepsPerPeriod≥1000. Explicit Euler swings periapsis around.`,
      );
    },
  },
  {
    id: "orbit-closure",
    kind: "accuracy",
    title: "After one period the position returns",
    law: "r(T) = r(0),  T = 2π √(a³/GM)",
    run: ({ params, state }) => {
      if (state.closureError <= 5e-3) return pass(`|r(T)−r(0)|/a = ${formatSci(state.closureError, 2)}`);
      if (Math.abs(params.forceExponent - 2) > 1e-9) {
        return fail(
          `After one period the position is off by ${formatSci(state.closureError, 3)} times a.`,
          `Fix: At forceExponent=${params.forceExponent} the orbit does not close on the Keplerian period T=2π√(a³/GM) (the position is off by ${formatSci(state.closureError, 3)} a). Only the inverse-square law, forceExponent=2, closes.`,
        );
      }
      return fail(
        `After one period the position is off by ${formatSci(state.closureError, 3)} times a.`,
        `Fix: The numerical orbit does not close on T=2π√(a³/GM) (off by ${formatSci(state.closureError, 3)} a). Set integrator=0, stepsPerPeriod≥1000, and forceExponent=2. Explicit Euler (integrator=1) draws a spiral.`,
      );
    },
  },
  {
    id: "analytic-agreement",
    kind: "accuracy",
    title: "The trajectory matches the Keplerian ellipse",
    law: "x = a (cos E − e),  y = a √(1−e²) sin E",
    run: ({ params, state }) => {
      if (state.analyticRms <= 5e-3 && Math.abs(params.forceExponent - 2) < 1e-9) {
        return pass(`RMS / a = ${formatSci(state.analyticRms, 2)}`);
      }
      return fail(
        `The RMS error against the analytic ellipse is ${formatSci(state.analyticRms, 3)} times a.`,
        `Fix: The samples have left the Keplerian ellipse x=a(cos E−e), y=a√(1−e²) sin E (RMS ${formatSci(state.analyticRms, 3)} a). This identity requires forceExponent=2 and a symplectic step, integrator=0. Now forceExponent=${params.forceExponent}, integrator=${integratorName(params)}, stepsPerPeriod=${Math.round(params.stepsPerPeriod)}.`,
      );
    },
  },
  {
    id: "kepler-third",
    kind: "identity",
    title: "The radial period matches Kepler's third law",
    law: "T = 2π √(a³/GM)",
    run: ({ params, state }) => {
      const err = Math.abs(state.periodRatio - 1);
      if (err <= 0.008) return pass(`T_measured / T = ${formatSci(state.periodRatio, 4)}`);
      return fail(
        `The measured period is ${formatSci(state.periodRatio, 4)} times the Keplerian period.`,
        `Fix: The time from periapsis to periapsis does not match T=2π√(a³/GM) (ratio ${formatSci(state.periodRatio, 4)}). Either forceExponent=${params.forceExponent} has left the inverse-square α=2, or the step of integrator=${integratorName(params)}, stepsPerPeriod=${Math.round(params.stepsPerPeriod)}, is too coarse.`,
      );
    },
  },
  {
    id: "no-divergence",
    kind: "divergence",
    title: "The orbit stays at a finite radius",
    law: "|r| is bounded",
    run: ({ params, state }) => {
      if (!state.diverged && state.maxRadius < 8 * state.semiMajor && state.samples.every((sample) => Number.isFinite(sample.x) && Number.isFinite(sample.y))) {
        return pass(`max |r| = ${formatSci(state.maxRadius, 3)} a`);
      }
      return fail(
        `max |r| = ${formatSci(state.maxRadius, 3)}. The orbit has diverged.`,
        `Fix: The time evolution has diverged (max |r|=${formatSci(state.maxRadius, 3)}). forceExponent=${params.forceExponent}, integrator=${integratorName(params)}, stepsPerPeriod=${Math.round(params.stepsPerPeriod)}. For the acceleration a=−GM r/|r|^{α+1}, return to velocity Verlet at α=2.`,
      );
    },
  },
  {
    id: "resonance-lock",
    kind: "identity",
    title: "The 3:2 resonant argument stands still",
    law: "σ = 2 λ₁ − 3 λ₂,  a₂/a₁ = (3/2)^{2/3}",
    run: ({ params, state }) => {
      if (state.pair.sigmaDrift <= 1e-6) return pass(`max |σ| = ${formatSci(state.pair.sigmaDrift, 2)} rad`);
      return fail(
        `The resonant argument moved by ${formatSci(state.pair.sigmaDrift, 4)} rad.`,
        `Fix: resonanceDetune=${params.resonanceDetune} shifts the outer semi-major axis to a₂=a₁·(3/2)^{2/3}·(1+δ). At the 3:2 resonance δ=0, and σ=2λ₁−3λ₂ is constant. |σ| has now moved by ${formatSci(state.pair.sigmaDrift, 4)} rad. Return resonanceDetune to 0.`,
      );
    },
  },
  {
    id: "relative-closure",
    kind: "symmetry",
    title: "The relative orbit closes in one stroke",
    law: "r₂(t) − r₁(t) closes over the superperiod",
    run: ({ params, state }) => {
      if (state.pair.relativeClosure <= 1e-4) {
        return pass(`|Δr_rel| = ${formatSci(state.pair.relativeClosure, 2)}`);
      }
      return fail(
        `The ends of the relative orbit differ by ${formatSci(state.pair.relativeClosure, 4)}.`,
        `Fix: r₂−r₁ does not close over the superperiod (the discrepancy is ${formatSci(state.pair.relativeClosure, 4)}). It closes when a₂/a₁=(3/2)^{2/3}, that is, when resonanceDetune=0. Now δ=${params.resonanceDetune}.`,
      );
    },
  },
];
