import { fail, pass } from "../../core/outcome.js";
import { GIBBS_CONSTANT, formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { classicalCoefficient, type FourierParams, type FourierState } from "./simulate.js";

const gibbsOvershoot = GIBBS_CONSTANT - 1;

function classical(params: FourierParams): boolean {
  return Math.round(params.harmonicMode) === 0 && Math.round(params.sigma) === 0 && Math.abs(params.decay - 1) < 1e-9;
}

function coefficientFix(params: FourierParams): string {
  return `Fix: The square-wave coefficients are b_n = 4/(π n) for odd n and 0 for even n. Now harmonicMode=${Math.round(params.harmonicMode)}, sigma=${Math.round(params.sigma)}, decay=${params.decay}. The classical partial sum is harmonicMode=0, sigma=0, decay=1, and S_N(x)=(4/π) Σ_{k=0}^{N-1} sin((2k+1)x)/(2k+1). The σ factor sinc(n/(N+1)) removes the Gibbs overshoot, and the even orders break the symmetry f(π−x)=f(x).`;
}

export const fourierChecks: Array<CheckDef<FourierParams, FourierState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same truncation yields the same partial sum",
    law: "S_N is a function of the parameters alone",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed) as FourierState;
      const same = again.atHalfPi === state.atHalfPi && again.energy === state.energy && again.peakY === state.peakY;
      return same
        ? pass("S(π/2), the crest, and Σ b² match a second run")
        : fail(
            "The same parameters do not reproduce the partial sum.",
            "Fix: Do not put a random source into the Fourier partial sum. b_n is fixed by n together with harmonicMode, sigma, decay, and amplitude.",
          );
    },
  },
  {
    id: "coefficient-law",
    kind: "identity",
    title: "The coefficients follow the square-wave law",
    law: "b_n = 4/(π n) (n odd), 0 (n even)",
    run: ({ params, state }) => {
      if (!classical(params)) {
        return fail(
          `The coefficients have left the law (harmonicMode=${Math.round(params.harmonicMode)}, sigma=${Math.round(params.sigma)}, decay=${params.decay}).`,
          coefficientFix(params),
        );
      }
      const expectedN = [];
      for (let k = 0; k < Math.round(params.terms); k++) expectedN.push(2 * k + 1);
      let worst = 0;
      if (expectedN.length !== state.harmonics.length) worst = Infinity;
      for (let i = 0; i < expectedN.length; i++) {
        const n = expectedN[i];
        const got = state.coefficients[i];
        if (n === undefined || got === undefined || state.harmonics[i] !== n) {
          worst = Infinity;
          break;
        }
        worst = Math.max(worst, Math.abs(got - classicalCoefficient(n) * params.amplitude));
      }
      return worst < 1e-9
        ? pass(`max |Δb| = ${formatSci(worst, 2)}`)
        : fail(`The coefficients are off by ${formatSci(worst)}.`, coefficientFix(params));
    },
  },
  {
    id: "reflection-symmetry",
    kind: "symmetry",
    title: "f(π − x) = f(x) survives in the partial sum",
    law: "S(π − x) − S(x) = 0",
    run: ({ params, state }) => {
      return state.symmetryError < 1e-8
        ? pass(`max |S(π−x)−S(x)| = ${formatSci(state.symmetryError, 2)}`)
        : fail(
            `The reflection symmetry is broken by ${formatSci(state.symmetryError, 4)}.`,
            `Fix: Even sines are breaking f(π−x)=f(x) (measured ${formatSci(state.symmetryError, 4)}). Set harmonicMode=0 so that b_n = 4/(π n) remains only for odd n. harmonicMode is currently ${Math.round(params.harmonicMode)}.`,
          );
    },
  },
  {
    id: "leibniz-point",
    kind: "accuracy",
    title: "At x = π/2 the sum is the Leibniz series",
    law: "S_N(π/2) = (4/π) Σ (−1)^k/(2k+1)",
    run: ({ params, state }) => {
      const terms = Math.max(1, Math.round(params.terms));
      let sum = 0;
      for (let k = 0; k < terms; k++) sum += ((k % 2 === 0 ? 1 : -1) / (2 * k + 1));
      const expected = params.amplitude * (4 / Math.PI) * sum;
      const err = Math.abs(state.atHalfPi - expected);
      if (!classical(params) || err > 1e-8) {
        return fail(
          `S(π/2) = ${formatFixed(state.atHalfPi, 6)}, and the Leibniz sum is ${formatFixed(expected, 6)}.`,
          `Fix: The partial sum at x=π/2 is (4A/π) Σ_{k=0}^{N-1} (−1)^k/(2k+1), with A=amplitude. The discrepancy is ${formatSci(err)}. Return to the odd orders with harmonicMode=0, sigma=0, and decay=1.`,
        );
      }
      if (terms >= 40 && Math.abs(state.atHalfPi - params.amplitude) > 0.02) {
        return fail(
          `Even at N=${terms}, S(π/2) stands ${formatSci(Math.abs(state.atHalfPi - params.amplitude))} away from the amplitude.`,
          "Fix: Away from the jump, at x=π/2, the partial sum approaches the amplitude A. Set terms to 40 or more, and keep the coefficients at 4A/(π n) on the odd orders.",
        );
      }
      return pass(`S(π/2) = ${formatFixed(state.atHalfPi, 6)}`);
    },
  },
  {
    id: "gibbs-overshoot",
    kind: "identity",
    title: "The overshoot reaches the Gibbs constant, and stays",
    law: "lim max S = (2/π) Si(π)",
    run: ({ params, state }) => {
      const target = params.amplitude * GIBBS_CONSTANT;
      const gap = Math.abs(state.peakY - target);
      const overshoot = state.peakY - params.amplitude;
      if (!classical(params) || Math.round(params.terms) < 40 || gap > 0.004 * Math.max(1, Math.abs(params.amplitude)) || overshoot < 0.12 * params.amplitude) {
        return fail(
          `The first crest is ${formatFixed(state.peakY, 5)}, the Gibbs limit is ${formatFixed(target, 5)}, and the overshoot is ${formatFixed(overshoot, 5)}.`,
          `Fix: The overshoot peak−A = ${formatFixed(overshoot, 5)} has not settled on the Gibbs constant (2/π)Si(π)−1 ≈ ${formatFixed(gibbsOvershoot, 6)}. terms=${Math.round(params.terms)}, sigma=${Math.round(params.sigma)}, decay=${params.decay}, harmonicMode=${Math.round(params.harmonicMode)}. Use terms≥40, sigma=0, decay=1, and harmonicMode=0 in the partial sum (4/π)Σ sin((2k+1)x)/(2k+1). The σ factor erases the crest.`,
        );
      }
      return pass(`crest ${formatFixed(state.peakY, 5)}, limit ${formatFixed(target, 5)}, x=${formatFixed(state.peakX, 4)}`);
    },
  },
  {
    id: "parseval-energy",
    kind: "conservation",
    title: "The coefficient energy matches the Parseval partial sum",
    law: "Σ b_n² → (1/π) ∫_{−π}^{π} f² dx / 1 = 2 A²",
    run: ({ params, state }) => {
      let expected = 0;
      const terms = Math.max(1, Math.round(params.terms));
      for (let k = 0; k < terms; k++) {
        const b = classicalCoefficient(2 * k + 1) * params.amplitude;
        expected += b * b;
      }
      const err = Math.abs(state.energy - expected);
      const full = 2 * params.amplitude * params.amplitude;
      if (err > 1e-6 || state.energy > full + 1e-6) {
        return fail(
          `Σ b² = ${formatFixed(state.energy, 6)}, the odd partial sum is ${formatFixed(expected, 6)}, and the full energy is ${formatFixed(full, 4)}.`,
          `Fix: Parseval's identity for the square wave is Σ_{n odd} [4A/(π n)]² = 2 A². The measured Σ b²=${formatFixed(state.energy, 5)} does not match the truncated odd sum ${formatFixed(expected, 5)}. Return to harmonicMode=0, sigma=0, and decay=1.`,
        );
      }
      return pass(`Σ b² = ${formatFixed(state.energy, 6)} / ${formatFixed(full, 4)}`);
    },
  },
  {
    id: "bounded",
    kind: "divergence",
    title: "The partial sum stays finite",
    law: "|S_N| stays on the order of the Gibbs constant",
    run: ({ params, state }) => {
      const finite = state.ys.every((value) => Number.isFinite(value));
      const limit = 4 * Math.max(1, Math.abs(params.amplitude));
      if (!finite || state.maxAbs > limit) {
        return fail(
          `max |S| = ${formatSci(state.maxAbs, 4)}.`,
          `Fix: The greatest absolute value of the partial sum, ${formatSci(state.maxAbs, 4)}, is diverging. decay=${params.decay} is the exponent in b_n ∝ n^{−decay}, and a square wave has decay=1 (b_n=4/(π n)). For decay<1 the terms do not fall, and the sum leaves the plate.`,
        );
      }
      return pass(`max |S| = ${formatFixed(state.maxAbs, 4)}`);
    },
  },
];
