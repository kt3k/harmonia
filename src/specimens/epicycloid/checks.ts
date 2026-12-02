import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { roulettePoint, type EpicycloidParams, type EpicycloidState } from "./simulate.js";

function integerRatio(state: EpicycloidState): boolean {
  return Number.isFinite(state.k) && Math.abs(state.k - Math.round(state.k)) < 1e-6 && state.k >= 1;
}

export const epicycloidChecks: Array<CheckDef<EpicycloidParams, EpicycloidState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed retraces the roulette",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.points.length === again.points.length && state.arcLength === again.arcLength && state.cuspCount === again.cuspCount;
      return same
        ? pass(`seed=${seed} reproduces ${state.points.length} samples`)
        : fail(
            "The same parameters and seed do not reproduce the curve.",
            "Fix: The roulette of a circle is deterministic. fixedRadius, rollingRadius, penRatio, and slip determine it.",
          );
    },
  },
  {
    id: "formula",
    kind: "identity",
    title: "The samples follow the rolling-circle formula",
    law: "x = (a ± b) cos θ ∓ d cos(((a ± b)/b) θ)",
    run: ({ params, state }) => {
      if (state.degenerate) {
        return fail(
          "The rolling circle does not fit inside the fixed circle.",
          "Fix: Set rollingRadius below fixedRadius. A hypocycloid (kind = 1) rolls inside, so b < a. The epicycloid presets keep kind = 0.",
        );
      }
      let worst = 0;
      for (const point of [state.points[0], state.points[40], state.points[200], state.points[800]]) {
        if (!point) continue;
        const again = roulettePoint(point.theta, state.a, state.b, state.d, state.outside, params.slip);
        worst = Math.max(worst, Math.hypot(again.x - point.x, again.y - point.y));
      }
      return worst < 1e-8
        ? pass(`formula mismatch ${formatSci(worst, 2)}`)
        : fail(
            `A sample misses the roulette formula by ${formatSci(worst, 3)}.`,
            `Fix: For an epicycloid, x = (a+b) cos θ − d cos(((a+b)/b)(1+slip) θ). fixedRadius a = ${params.fixedRadius}, rollingRadius b = ${params.rollingRadius}, penRatio = ${params.penRatio}.`,
          );
    },
  },
  {
    id: "closure",
    kind: "symmetry",
    title: "A rational ratio closes",
    law: "a/b = p/q  ⇒  the curve returns after q turns, when slip = 0",
    run: ({ params, state }) => {
      if (state.degenerate) {
        return fail(
          "There is no closed hypocycloid when the inner circle is too large.",
          "Fix: Set kind to 0, or set rollingRadius below fixedRadius. Closure wants a/b = p/q with the pen returning after q turns.",
        );
      }
      if (state.turns <= 0) {
        return fail(
          "No small rational ratio was found, so the curve is not known to close.",
          "Fix: Set fixedRadius to 2 and rollingRadius to 1. Then a/b = 2, and the nephroid closes after one turn.",
        );
      }
      return state.closureError < 1e-4
        ? pass(`return error ${formatSci(state.closureError, 2)} after ${state.turns} turn(s)`)
        : fail(
            `After ${state.turns} turn(s) the pen is still ${formatSci(state.closureError, 3)} from its start.`,
            `Fix: Set slip to 0. Rolling without slip rotates the moving circle through ((a±b)/b) θ, and that angle is a whole number of turns when a/b = p/q. slip = ${params.slip} adds a fraction to the roll.`,
          );
    },
  },
  {
    id: "arc-length",
    kind: "accuracy",
    title: "A rim-traced integer roulette has length 8(a ± b)",
    law: "L = 8(a + b) outside,   L = 8(a − b) inside",
    run: ({ params, state }) => {
      if (!integerRatio(state) || state.turns !== 1) {
        return fail(
          `a/b = ${formatFixed(state.k, 4)} is not a positive integer.`,
          "Fix: Set fixedRadius to 2 and rollingRadius to 1 (or any pair with a/b a positive integer, and b < a if kind = 1). The length 8(a±b) is the length of that closed rim curve.",
        );
      }
      if (Math.abs(params.penRatio - 1) > 1e-6) {
        return fail(
          "The pen is off the rim, so the cusp length formula does not apply.",
          `Fix: Set penRatio to 1. The length 8(a±b) belongs to the curve traced by a point on the rolling circle. penRatio = d/b is now ${params.penRatio}.`,
        );
      }
      if (Math.abs(params.slip) > 1e-8) {
        return fail(
          "Slip changes the path length.",
          `Fix: Set slip to 0. The length 8(a±b) is derived for rolling without slip, where the speed is 2(a±b) |sin((a/(2b)) θ)|. slip is ${params.slip}.`,
        );
      }
      if (state.degenerate || !Number.isFinite(state.expectedLength)) {
        return fail(
          "The comparison length is not defined.",
          "Fix: Set kind to 0, fixedRadius to 2, and rollingRadius to 1. Then L = 8(a+b) = 24.",
        );
      }
      const err = Math.abs(state.arcLength - state.expectedLength) / state.expectedLength;
      return err < 5e-3
        ? pass(`L = ${formatFixed(state.arcLength, 3)} against ${formatFixed(state.expectedLength, 3)}`)
        : fail(
            `The polygonal length ${formatFixed(state.arcLength, 3)} misses ${formatFixed(state.expectedLength, 3)}.`,
            `Fix: The rim epicycloid has length 8(a+b) and the rim hypocycloid 8(a−b), for a/b an integer and slip = 0. fixedRadius = ${params.fixedRadius}, rollingRadius = ${params.rollingRadius}.`,
          );
    },
  },
  {
    id: "cusps",
    kind: "symmetry",
    title: "An integer ratio puts one cusp on each arch, on the fixed circle",
    law: "k = a/b cusps, each at distance a from the center",
    run: ({ params, state }) => {
      if (!integerRatio(state)) {
        return fail(
          `a/b = ${formatFixed(state.k, 4)} does not count out a whole number of cusps.`,
          "Fix: Set fixedRadius to 2 and rollingRadius to 1. Then there are k = a/b cusps. A cardioid has k = 1, a nephroid k = 2, an astroid k = 4.",
        );
      }
      if (Math.abs(params.penRatio - 1) > 1e-6 || Math.abs(params.slip) > 1e-8) {
        return fail(
          `The trace has ${state.cuspCount} cusps instead of ${Math.round(state.k)}.`,
          `Fix: Set penRatio to 1 and slip to 0. The speed vanishes, and the cusp lies on the fixed circle, only when the pen is on the rim and the circle does not slip. penRatio is ${params.penRatio}, slip is ${params.slip}.`,
        );
      }
      const countOk = state.cuspCount === Math.round(state.k);
      const radiusOk = Number.isFinite(state.cuspRadius) && Math.abs(state.cuspRadius - state.a) < 1e-2 * Math.max(1, state.a);
      return countOk && radiusOk
        ? pass(`${state.cuspCount} cusps at radius ${formatFixed(state.cuspRadius, 4)}`)
        : fail(
            `Found ${state.cuspCount} cusps at mean radius ${formatFixed(state.cuspRadius, 4)}; expected ${Math.round(state.k)} at radius ${formatFixed(state.a, 4)}.`,
            `Fix: Set penRatio to 1, slip to 0, and keep a/b an integer. Cusps of the rim curve sit on the fixed circle, |r| = fixedRadius. kind is ${params.kind}.`,
          );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The roulette stays finite",
    law: "x and y are finite",
    run: ({ state }) => {
      const bad = state.degenerate || state.points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y));
      return bad
        ? fail(
            "A sample of the roulette is not finite.",
            "Fix: Set kind to 0, or keep rollingRadius below fixedRadius for kind = 1. Both radii must be positive and finite.",
          )
        : pass(`${state.points.length} samples are finite`);
    },
  },
];
