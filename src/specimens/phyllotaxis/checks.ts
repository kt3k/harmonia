import { fail, pass } from "../../core/outcome.js";
import { GOLDEN_ANGLE, GOLDEN_ANGLE_DEG, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import {
  familiesAreConsecutiveFibonacci,
  floretRadius,
  simulatePhyllotaxis,
  type PhyllotaxisParams,
  type PhyllotaxisState,
} from "./simulate.js";

const goldenDeg = GOLDEN_ANGLE_DEG.toFixed(6);

export const phyllotaxisChecks: Array<CheckDef<PhyllotaxisParams, PhyllotaxisState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed yields the same points",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = JSON.stringify(state.points) === JSON.stringify(again.points);
      return same
        ? pass(`seed=${seed} reproduces all ${state.points.length} points`)
        : fail(
            "The same parameters and seed do not reproduce the points.",
            "Fix: Do not put a random source or a clock into the phyllotactic sequence. θ_n = n α and r_n = c n^β depend on neither the seed nor the time.",
          );
    },
  },
  {
    id: "radial-identity",
    kind: "identity",
    title: "The coordinates follow the radial law",
    law: "r_n = c n^β,  (x, y) = r (cos θ, sin θ)",
    run: ({ params, state }) => {
      let worst = 0;
      let worstI = 0;
      for (const point of state.points) {
        const r = floretRadius(point.i, params.scale, params.radialExponent);
        const theta = (point.i * params.angleDeg * Math.PI) / 180;
        const dx = point.x - r * Math.cos(theta);
        const dy = point.y - r * Math.sin(theta);
        const err = Math.hypot(dx, dy, point.r - r);
        if (err > worst) {
          worst = err;
          worstI = point.i;
        }
      }
      return worst < 1e-9
        ? pass(`max |Δr| = ${formatSci(worst, 2)}`)
        : fail(
            `Point ${worstI} sits ${formatSci(worst)} off r = c n^β.`,
            `Fix: Place point ${worstI} at r = scale · n^radialExponent = ${params.scale} · ${worstI}^${params.radialExponent}. The measured error is ${formatSci(worst)}.`,
          );
    },
  },
  {
    id: "golden-angle",
    kind: "symmetry",
    title: "The divergence is the golden angle",
    law: "α = π(3−√5)",
    run: ({ state }) => {
      const step = state.points[1]?.theta ?? Number.NaN;
      const err = Math.abs(step - GOLDEN_ANGLE);
      return err < 1e-8
        ? pass(`θ_1 = ${formatSci(step, 6)} rad`)
        : fail(
            `The step between neighbors is ${formatSci(step, 6)} rad, not the golden angle π(3−√5) ≈ ${formatSci(GOLDEN_ANGLE, 6)}.`,
            `Fix: Set angleDeg to (3−√5)×180 ≈ ${goldenDeg}. The present divergence is either close to a rational part of a turn, or simply off the golden angle. The phyllotactic divergence is θ_n = n π(3−√5).`,
          );
    },
  },
  {
    id: "equal-area",
    kind: "identity",
    title: "Each point claims the same area",
    law: "π(r_{n+1}² − r_n²) = π c²",
    run: ({ params, state }) => {
      return state.areaVariation < 1e-6
        ? pass(`relative scatter of the ring areas ${formatSci(state.areaVariation, 2)}`)
        : fail(
            `The relative scatter of the ring areas is ${formatSci(state.areaVariation, 3)}.`,
            `Fix: At radialExponent=${params.radialExponent}, π(r_{n+1}²−r_n²) is not constant. With radialExponent=1/2, r_n=c√n and the difference is π c² (c=scale=${params.scale}).`,
          );
    },
  },
  {
    id: "angular-uniqueness",
    kind: "divergence",
    title: "Points do not share a ray",
    law: "nα mod 2π is distinct for each n",
    run: ({ params, state }) => {
      return state.collisionFraction < 0.02
        ? pass(`overlap ${(state.collisionFraction * 100).toFixed(2)}%`)
        : fail(
            `${(state.collisionFraction * 100).toFixed(1)}% of the points lie on the same angle as another.`,
            `Fix: angleDeg=${params.angleDeg} is close to a rational part of the circle, so the sequence collapses onto a few arms. Return angleDeg to (3−√5)×180≈${goldenDeg}, the golden angle π(3−√5).`,
          );
    },
  },
  {
    id: "fibonacci-parastichy",
    kind: "symmetry",
    title: "The parastichies are consecutive Fibonacci numbers",
    law: "nearest-neighbor index gaps ∈ {F_k, F_{k+1}}",
    run: ({ params, state }) => {
      if (params.count < 180) {
        return fail(
          `count=${Math.round(params.count)} is too small for a stable parastichy count.`,
          "Fix: Set count to at least 200. Under the golden angle α=π(3−√5) and r_n=c√n, the parastichy numbers are consecutive Fibonacci numbers.",
        );
      }
      if (familiesAreConsecutiveFibonacci(state.families)) {
        return pass(`parastichies ${state.families.join(" · ")}`);
      }
      const shown = state.families.length > 0 ? state.families.join(", ") : "none found";
      return fail(
        `The nearest-neighbor index gaps are [${shown}], not consecutive Fibonacci numbers.`,
        `Fix: Only the golden angle makes the parastichies F_k and F_{k+1}. Set angleDeg=(3−√5)×180≈${goldenDeg}, radialExponent=1/2, and count≥200. The present divergence is angleDeg=${params.angleDeg}.`,
      );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The coordinates are finite",
    law: "x, y, and r are finite at every point",
    run: ({ state }) => {
      const bad = state.points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.r));
      return bad
        ? fail(
            "A coordinate is not finite.",
            "Fix: r_n = scale · n^radialExponent has diverged. Return radialExponent to 1/2 and scale to a positive finite value.",
          )
        : pass(`${state.points.length} points are finite`);
    },
  },
];

export function simulateTamperedRadial(params: PhyllotaxisParams, seed: number): PhyllotaxisState {
  const state = simulatePhyllotaxis(params, seed);
  const point = state.points[12];
  if (point) {
    point.r += 0.4;
    point.x = point.r * Math.cos(point.theta);
    point.y = point.r * Math.sin(point.theta);
  }
  return state;
}
