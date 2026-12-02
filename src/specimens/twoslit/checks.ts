import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { twoSlitLaw, type TwoSlitParams, type TwoSlitState } from "./simulate.js";

function separation(params: TwoSlitParams): number {
  return Math.max(1, params.slitSeparation);
}

function width(params: TwoSlitParams): number {
  return Math.max(0.4, params.slitWidth);
}

export const twoSlitChecks: Array<CheckDef<TwoSlitParams, TwoSlitState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed repeats the fringes",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.intensity.length === again.intensity.length && state.central === again.central && state.firstDark === again.firstDark;
      return same
        ? pass(`seed=${seed} reproduces ${state.intensity.length} samples`)
        : fail(
            "The same parameters and seed do not reproduce the screen.",
            "Fix: I(s) = cos²(π d s + φ/2) sinc²(π a s) has no random source. s = x/(λL).",
          );
    },
  },
  {
    id: "central-maximum",
    kind: "accuracy",
    title: "In-phase slits are brightest on the axis",
    law: "I(0) = 1 when φ = 0",
    run: ({ params, state }) => {
      if (Math.abs(state.central - 1) < 1e-3) return pass(`I(0) = ${formatFixed(state.central, 4)}`);
      return fail(
        `The center of the screen has intensity ${formatFixed(state.central, 4)}, not 1.`,
        `Fix: Set slitPhaseDeg to 0. On the axis the two paths are equal, so the waves arrive in phase and I(0) = cos²(φ/2) = 1. slitPhaseDeg is ${params.slitPhaseDeg}.`,
      );
    },
  },
  {
    id: "dark-fringe",
    kind: "accuracy",
    title: "The first dark fringe sits at half a wavelength of path",
    law: "d sin θ = λ/2  ⇒  I = 0",
    run: ({ params, state }) => {
      if (state.firstDark < 1e-3) return pass(`I(λL /(2d)) = ${formatSci(state.firstDark, 2)}`);
      if (Math.abs(params.pathFactor - 1) > 1e-6) {
        return fail(
          `The geometric dark fringe is still bright: I = ${formatFixed(state.firstDark, 4)}.`,
          `Fix: Set pathFactor to 1. The path difference is d sin θ, so the first minimum is at s = 1/(2d), where s = x/(λL). pathFactor=${params.pathFactor} multiplies that path.`,
        );
      }
      return fail(
        `The geometric dark fringe is still bright: I = ${formatFixed(state.firstDark, 4)}.`,
        `Fix: Set slitPhaseDeg to 0. A relative phase φ moves the condition d sin θ + (φ/2π) λ = λ/2 off the midline's first dark fringe. slitPhaseDeg is ${params.slitPhaseDeg}.`,
      );
    },
  },
  {
    id: "bright-fringe",
    kind: "accuracy",
    title: "The first bright fringe carries the single-slit envelope",
    law: "I(1/d) = sinc²(π a / d)",
    run: ({ params, state }) => {
      const d = separation(params);
      const a = width(params);
      const expected = twoSlitLaw(1 / d, d, a);
      const err = Math.abs(state.firstBright - expected);
      if (err < 2e-3) return pass(`I(1/d) = ${formatFixed(state.firstBright, 4)}`);
      if (Math.round(params.envelope) === 0) {
        return fail(
          `I(1/d) = ${formatFixed(state.firstBright, 4)}, while sinc²(π a/d) = ${formatFixed(expected, 4)}.`,
          "Fix: Set envelope to 1. The full pattern is cos²(π d s) times the single-slit factor sinc²(π a s). Without that factor the bright fringe is 1, not sinc²(π a/d).",
        );
      }
      if (Math.abs(params.pathFactor - 1) > 1e-6) {
        return fail(
          `I(1/d) = ${formatFixed(state.firstBright, 4)}, not the geometric value ${formatFixed(expected, 4)}.`,
          `Fix: Set pathFactor to 1. Bright fringes satisfy d sin θ = m λ, so the first one lies at s = 1/d and has intensity sinc²(π a/d). pathFactor is ${params.pathFactor}.`,
        );
      }
      return fail(
        `I(1/d) = ${formatFixed(state.firstBright, 4)}, not ${formatFixed(expected, 4)}.`,
        `Fix: Set slitPhaseDeg to 0. With the slits in phase, s = 1/d is a maximum of cos²(π d s) and I = sinc²(π a/d). slitPhaseDeg is ${params.slitPhaseDeg}.`,
      );
    },
  },
  {
    id: "fringe-spacing",
    kind: "accuracy",
    title: "Neighboring dark fringes are λL / d apart",
    law: "Δs = 1/d",
    run: ({ params, state }) => {
      if (!Number.isFinite(state.measuredSpacing)) {
        return fail(
          "Two dark fringes could not be found.",
          "Fix: Set pathFactor to 1, slitPhaseDeg to 0, and keep slitSeparation between 4 and 16 so the screen shows several fringes of spacing 1/d.",
        );
      }
      const expected = 1 / separation(params);
      const err = Math.abs(state.measuredSpacing - expected) / expected;
      return err < 0.03
        ? pass(`measured Δs = ${formatFixed(state.measuredSpacing, 4)}, law 1/d = ${formatFixed(expected, 4)}`)
        : fail(
            `The measured spacing ${formatFixed(state.measuredSpacing, 4)} is not 1/d = ${formatFixed(expected, 4)}.`,
            `Fix: Set pathFactor to 1. The fringe spacing is λL/d, which is 1/d in the coordinate s = x/(λL). pathFactor=${params.pathFactor} changes the spacing to 1/(pathFactor · d). slitSeparation is ${params.slitSeparation}.`,
          );
    },
  },
  {
    id: "envelope-zero",
    kind: "accuracy",
    title: "The single-slit envelope has zeros at a sin θ = m λ",
    law: "I(m / a) = 0 for m = 1, 2",
    run: ({ params, state }) => {
      if (state.envelopeZero < 5e-3) return pass(`envelope zeros sum to ${formatSci(state.envelopeZero, 2)}`);
      return fail(
        `The intensities at s = 1/a and s = 2/a sum to ${formatFixed(state.envelopeZero, 4)}, not 0.`,
        `Fix: Set envelope to 1. sinc(π a s) vanishes at s = m/a, and those missing orders stay dark only when the single-slit factor multiplies the fringes. envelope is ${params.envelope}, slitWidth is ${params.slitWidth}.`,
      );
    },
  },
  {
    id: "screen-symmetry",
    kind: "symmetry",
    title: "In-phase slits are symmetric about the axis",
    law: "I(s) = I(−s) when φ = 0",
    run: ({ params, state }) => {
      return state.symmetryError < 2e-3
        ? pass(`left-right mismatch ${formatSci(state.symmetryError, 2)}`)
        : fail(
            `The two sides of the screen differ by ${formatFixed(state.symmetryError, 4)}.`,
            `Fix: Set slitPhaseDeg to 0. A relative phase φ replaces cos²(π d s) by cos²(π d s + φ/2), which is no longer even. slitPhaseDeg is ${params.slitPhaseDeg}.`,
          );
    },
  },
  {
    id: "intensity-bound",
    kind: "divergence",
    title: "Intensity stays between 0 and 1",
    law: "0 ≤ I(s) ≤ 1",
    run: ({ state }) => {
      const finite = state.intensity.every((value) => Number.isFinite(value));
      return finite && state.peakBound <= 1e-6
        ? pass("the screen is within [0, 1]")
        : fail(
            "The intensity left the interval [0, 1].",
            "Fix: I is a product of cos² and sinc², both in [0, 1]. Keep slitSeparation, slitWidth, and pathFactor finite, and keep envelope at 0 or 1.",
          );
    },
  },
];
