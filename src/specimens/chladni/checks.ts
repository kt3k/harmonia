import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import {
  chladniField,
  eigenvalue,
  expectedNorm,
  type ChladniParams,
  type ChladniState,
} from "./simulate.js";

function fieldOf(params: ChladniParams): (x: number, y: number) => number {
  const m = Math.max(1, Math.round(params.modeM));
  const n = Math.max(1, Math.round(params.modeN));
  return (x, y) => chladniField(x, y, m, n, params.alpha, params.contamination);
}

export const chladniChecks: Array<CheckDef<ChladniParams, ChladniState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed yields the same plate",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.values.length === again.values.length && state.values.every((value, index) => value === again.values[index]);
      return same
        ? pass(`seed=${seed} reproduces the ${state.resolution}² grid`)
        : fail(
            "The same parameters and seed do not reproduce the plate.",
            "Fix: u = sin(mπx) sin(nπy) + α sin(nπx) sin(mπy) has no random source. modeM, modeN, and alpha determine it.",
          );
    },
  },
  {
    id: "helmholtz",
    kind: "identity",
    title: "The plate is an eigenfunction",
    law: "∇²u + π²(m² + n²) u = 0",
    run: ({ params, state }) => {
      const field = fieldOf(params);
      const lambda = eigenvalue(state.m, state.n);
      const h = 1e-4;
      let worst = 0;
      for (let i = 1; i <= 6; i++) {
        for (let j = 1; j <= 6; j++) {
          const x = i / 7;
          const y = j / 7;
          const u = field(x, y);
          const uxx = (field(x + h, y) + field(x - h, y) - 2 * u) / (h * h);
          const uyy = (field(x, y + h) + field(x, y - h) - 2 * u) / (h * h);
          const residual = uxx + uyy + lambda * u;
          const scale = Math.max(1, Math.abs(lambda * u));
          worst = Math.max(worst, Math.abs(residual) / scale);
        }
      }
      return worst < 2e-4
        ? pass(`relative residual ${formatSci(worst, 2)} at λ = ${formatFixed(lambda, 2)}`)
        : fail(
            `The Helmholtz residual is ${formatSci(worst, 3)}, so this is not the mode (m, n).`,
            `Fix: Set contamination to 0. The pair sin(mπx)sin(nπy) and sin(nπx)sin(mπy) share λ = π²(m²+n²) = π²(${state.m}²+${state.n}²). The foreign mode (m+1, n+1) has a different eigenvalue. contamination is now ${params.contamination}.`,
          );
    },
  },
  {
    id: "degeneracy",
    kind: "symmetry",
    title: "Swapping the indices does not change the pitch",
    law: "λ(m, n) = λ(n, m) = π²(m² + n²)",
    run: ({ state }) => {
      const swapped = eigenvalue(state.n, state.m);
      const err = Math.abs(state.lambda - swapped);
      return err < 1e-9
        ? pass(`λ = ${formatFixed(state.lambda, 4)}`)
        : fail(
            `λ(m, n) and λ(n, m) differ by ${formatSci(err)}.`,
            `Fix: The simply supported square has λ = π²(modeM² + modeN²). With modeM=${state.m} and modeN=${state.n} the two orders are the same number, so a superposition stays at that pitch.`,
          );
    },
  },
  {
    id: "nodal-symmetry",
    kind: "symmetry",
    title: "Equal weights mirror the plate across y = x",
    law: "α = ±1  ⇒  u(x, y) = ± u(y, x)",
    run: ({ params, state }) => {
      const equal = state.m === state.n || Math.abs(Math.abs(state.alpha) - 1) < 1e-6;
      if (!equal) {
        return fail(
          `alpha=${formatFixed(state.alpha, 3)} does not match the swapped mode.`,
          `Fix: Set alpha to 1 or −1. u = sin(mπx)sin(nπy) + α sin(nπx)sin(mπy) obeys u(x,y) = u(y,x) at α = 1 and u(x,y) = −u(y,x) at α = −1. Now alpha=${params.alpha}, modeM=${state.m}, modeN=${state.n}.`,
        );
      }
      const sign = state.alpha < 0 && state.m !== state.n ? -1 : 1;
      let worst = 0;
      for (let i = 0; i <= 12; i++) {
        for (let j = 0; j <= 12; j++) {
          const x = i / 12;
          const y = j / 12;
          const u = chladniField(x, y, state.m, state.n, state.alpha, state.contamination);
          const v = chladniField(y, x, state.m, state.n, state.alpha, state.contamination);
          worst = Math.max(worst, Math.abs(u - sign * v));
        }
      }
      return worst < 1e-8
        ? pass(`mirror mismatch ${formatSci(worst, 2)}`)
        : fail(
            `The mirror mismatch is ${formatSci(worst, 3)}.`,
            `Fix: Set contamination to 0. A term sin((m+1)πx) sin((n+1)πy) is not symmetric in the same way as the degenerate pair. contamination=${params.contamination}.`,
          );
    },
  },
  {
    id: "mode-norm",
    kind: "accuracy",
    title: "The degenerate pair has a known area",
    law: "∫ u² = (1 + α²) / 4   (m ≠ n)",
    run: ({ params, state }) => {
      const expected = expectedNorm(state.m, state.n, state.alpha);
      const n = 160;
      let sum = 0;
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const u = chladniField((i + 0.5) / n, (j + 0.5) / n, state.m, state.n, state.alpha, state.contamination);
          sum += u * u;
        }
      }
      const measured = sum / (n * n);
      const err = Math.abs(measured - expected) / Math.max(expected, 1e-6);
      return err < 2e-3
        ? pass(`∫u² = ${formatFixed(measured, 4)} against ${formatFixed(expected, 4)}`)
        : fail(
            `The measured ∫u² is ${formatFixed(measured, 4)}; the pair alone would give ${formatFixed(expected, 4)}.`,
            `Fix: Set contamination to 0. On the unit square, sin(mπx)sin(nπy) has norm-squared 1/4, and for m ≠ n the swapped mode is orthogonal, so ∫u² = (1+α²)/4. contamination=${params.contamination} adds the foreign mode.`,
          );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The plate stays finite",
    law: "u is finite at every sample",
    run: ({ state }) => {
      const bad = state.values.some((value) => !Number.isFinite(value));
      return bad
        ? fail(
            "A sample of the plate is not finite.",
            "Fix: Keep modeM, modeN, alpha, and contamination finite. u is a sum of sines.",
          )
        : pass(`${state.values.length} samples are finite`);
    },
  },
];
