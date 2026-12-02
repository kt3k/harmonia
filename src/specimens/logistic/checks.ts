import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import {
  CHAOS_ONSET,
  PERIOD_TWO_END,
  logisticMap,
  periodTwoPoints,
  type LogisticParams,
  type LogisticState,
} from "./simulate.js";

export const logisticChecks: Array<CheckDef<LogisticParams, LogisticState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed repeats the orbit",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = JSON.stringify(state.attractor) === JSON.stringify(again.attractor);
      return same
        ? pass(`seed=${seed} reproduces the attractor`)
        : fail(
            "The same parameters and seed do not reproduce the orbit.",
            "Fix: x ↦ r x (1 − x) is deterministic. r and x0 determine it.",
          );
    },
  },
  {
    id: "map-identity",
    kind: "identity",
    title: "Each step is the logistic map",
    law: "x_{n+1} = r x_n (1 − x_n)",
    run: ({ params, state }) => {
      let worst = 0;
      for (let i = 0; i < state.attractor.length - 1; i++) {
        const x = state.attractor[i];
        const next = state.attractor[i + 1];
        if (x === undefined || next === undefined) continue;
        worst = Math.max(worst, Math.abs(next - logisticMap(params.r, x)));
      }
      return worst < 1e-9
        ? pass(`max step error ${formatSci(worst, 2)}`)
        : fail(
            `A step misses r x (1 − x) by ${formatSci(worst, 3)}.`,
            `Fix: The recurrence is x ↦ r x (1 − x) with r = ${params.r}. The next value is that quadratic, not a neighboring map.`,
          );
    },
  },
  {
    id: "bounded-orbit",
    kind: "divergence",
    title: "For r ≤ 4 the orbit stays in the unit interval",
    law: "0 ≤ r ≤ 4 and x ∈ (0, 1)  ⇒  x_n ∈ (0, 1)",
    run: ({ params, state }) => {
      if (!(params.x0 > 0 && params.x0 < 1)) {
        return fail(
          `x0 = ${params.x0} is not inside (0, 1).`,
          "Fix: Set x0 to 0.4. The logistic map sends the open interval (0, 1) into itself only when it starts there. The endpoints 0 and 1 fall to the fixed point 0.",
        );
      }
      if (params.r > 4 || state.escaped) {
        return fail(
          `The orbit leaves [0, 1] at r = ${formatFixed(params.r, 4)}.`,
          "Fix: Set r to 3.2, and in any case to at most 4. The maximum of r x (1 − x) is r/4, which exceeds 1 once r > 4, and the iteration runs away.",
        );
      }
      const outside = state.attractor.some((value) => value <= 0 || value >= 1 || !Number.isFinite(value));
      return outside
        ? fail(
            "A point of the attractor left (0, 1).",
            "Fix: Set r to 3.2 and x0 to 0.4. For 0 < r ≤ 4 and x0 in (0, 1) the logistic orbit remains in (0, 1).",
          )
        : pass(`${state.attractor.length} points remain in (0, 1)`);
    },
  },
  {
    id: "fixed-point-unstable",
    kind: "accuracy",
    title: "Past r = 3 the fixed point repels",
    law: "|f'(x*)| = |2 − r| > 1,   x* = 1 − 1/r",
    run: ({ params, state }) => {
      const fixed = 1 - 1 / params.r;
      const identity = Math.abs(logisticMap(params.r, fixed) - fixed);
      if (identity > 1e-9) {
        return fail(
          "The claimed fixed point is not fixed.",
          `Fix: x* = 1 − 1/r satisfies r x* (1 − x*) = x*. With r = ${params.r}, x* = ${formatFixed(fixed, 6)}.`,
        );
      }
      if (state.fixedSlope > 1 + 1e-6) {
        return pass(`|2 − r| = ${formatFixed(state.fixedSlope, 4)} at x* = ${formatFixed(fixed, 4)}`);
      }
      return fail(
        `|2 − r| = ${formatFixed(state.fixedSlope, 4)}, so the fixed point still attracts.`,
        `Fix: Set r to 3.2. The fixed point x* = 1 − 1/r is attracting only while |2 − r| < 1, that is for r < 3. Past r = 3 it repels and the attractor has period 2. r is ${params.r}.`,
      );
    },
  },
  {
    id: "period-two",
    kind: "accuracy",
    title: "The attracting orbit is the period-2 pair",
    law: "x = (r + 1 ± √((r + 1)(r − 3))) / (2r),   3 < r < 1 + √6",
    run: ({ params, state }) => {
      const r = params.r;
      if (!(r > 3.05 && r < PERIOD_TWO_END - 0.02)) {
        return fail(
          `r = ${formatFixed(r, 4)} is outside the period-2 window.`,
          `Fix: Set r to 3.2. The period-2 points are real for r > 3 and attracting until the multiplier reaches −1 at r = 1 + √6 ≈ ${PERIOD_TWO_END.toFixed(6)}. Below r = 3 the attractor is the fixed point; past the window the cascade continues toward chaos near r∞ ≈ ${CHAOS_ONSET.toFixed(4)}.`,
        );
      }
      const pair = periodTwoPoints(r);
      if (!pair) {
        return fail(
          "The period-2 formula did not return two real points.",
          "Fix: Set r to 3.2. The discriminant (r + 1)(r − 3) is positive only for r > 3.",
        );
      }
      let worst = 0;
      for (const value of state.attractor.slice(-24)) {
        worst = Math.max(worst, Math.min(Math.abs(value - pair[0]), Math.abs(value - pair[1])));
      }
      if (worst > 1e-5) {
        return fail(
          `The orbit misses the period-2 points by ${formatSci(worst, 3)}.`,
          `Fix: Set r to 3.2 and x0 to 0.4. The attracting pair is (r+1 ± √((r+1)(r−3)))/(2r). At r = ${formatFixed(r, 4)} the samples did not land on it.`,
        );
      }
      const multiplier = r * (1 - 2 * pair[0]) * r * (1 - 2 * pair[1]);
      const analytic = 0.5 * Math.log(Math.abs(multiplier));
      const lyapunovError = Math.abs(state.lyapunov - analytic);
      if (!(analytic < -0.01) || lyapunovError > 0.03) {
        return fail(
          `The Lyapunov exponent ${formatFixed(state.lyapunov, 4)} does not match ½ log |multiplier| = ${formatFixed(analytic, 4)}.`,
          `Fix: Set r to 3.2. On the period-2 cycle λ = ½ log |f'(x1) f'(x2)| and it is negative while 3 < r < 1+√6. r is ${formatFixed(r, 4)}.`,
        );
      }
      return pass(`pair error ${formatSci(worst, 2)}, λ = ${formatFixed(state.lyapunov, 4)}`);
    },
  },
  {
    id: "period-two-bifurcation",
    kind: "accuracy",
    title: "Period 2 loses stability at 1 + √6",
    law: "f'(x1) f'(x2) = −1 at r = 1 + √6",
    run: () => {
      const pair = periodTwoPoints(PERIOD_TWO_END);
      if (!pair) {
        return fail(
          "The bifurcation value did not produce a real pair.",
          "Fix: The period-2 window ends at r = 1 + √6, where (r + 1)(r − 3) is still positive.",
        );
      }
      const multiplier = PERIOD_TWO_END * (1 - 2 * pair[0]) * PERIOD_TWO_END * (1 - 2 * pair[1]);
      const err = Math.abs(multiplier + 1);
      return err < 1e-9
        ? pass(`multiplier = ${formatFixed(multiplier, 8)} at r = ${formatFixed(PERIOD_TWO_END, 6)}`)
        : fail(
            `The multiplier at 1+√6 is ${formatFixed(multiplier, 6)}, not −1.`,
            "Fix: The period-2 cycle of x ↦ r x (1 − x) has multiplier −1 at r = 1 + √6. That is where period 4 is born.",
          );
    },
  },
];
