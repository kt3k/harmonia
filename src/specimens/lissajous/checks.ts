import { fail, pass } from "../../core/outcome.js";
import { formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { crossings, symmetryErrors, type LissajousParams, type LissajousState } from "./simulate.js";

function phaseOnLattice(phaseDeg: number): boolean {
  const wrapped = ((phaseDeg % 360) + 360) % 360;
  return Math.min(Math.abs(wrapped), Math.abs(wrapped - 180), Math.abs(wrapped - 360)) < 0.2
    || Math.min(Math.abs(wrapped - 90), Math.abs(wrapped - 270)) < 0.2;
}

function phaseIsOddMultiple(phaseDeg: number): boolean {
  const wrapped = ((phaseDeg % 360) + 360) % 360;
  return Math.abs(wrapped - 90) < 0.2 || Math.abs(wrapped - 270) < 0.2;
}

export const lissajousChecks: Array<CheckDef<LissajousParams, LissajousState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed draws the same curve",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = JSON.stringify(state.samples) === JSON.stringify(again.samples);
      return same
        ? pass(`seed=${seed} reproduces ${state.samples.length} samples`)
        : fail(
            "The same parameters and seed do not reproduce the curve.",
            "Fix: x = A e^{−γt} sin(ωx t + δ) and y = A e^{−γt} sin(ωy t) depend on neither a random source nor the clock. damping is γ.",
          );
    },
  },
  {
    id: "oscillator-energy",
    kind: "conservation",
    title: "Each oscillator keeps its energy",
    law: "(x/A)² + (v_x /(A ωx))² = 1",
    run: ({ params, state }) => {
      return state.energyError < 1e-6
        ? pass(`max |E − 1| = ${formatSci(state.energyError, 2)}`)
        : fail(
            `The harmonic energy drifts by ${formatSci(state.energyError, 3)}.`,
            `Fix: Set damping to 0. With a decay γ = damping, x = A e^{−γt} sin(ωx t + δ) and the oscillator energy (x/A)² + (v/(Aω))² is no longer 1. It is ${formatSci(state.energyError, 3)} off, at damping=${params.damping}.`,
          );
    },
  },
  {
    id: "closure",
    kind: "symmetry",
    title: "A rational frequency ratio closes",
    law: "ωx : ωy = p : q  ⇒  the curve returns at t = 2π",
    run: ({ params, state }) => {
      if (state.closureError < 1e-6) {
        return pass(`return error ${formatSci(state.closureError, 2)}`);
      }
      if (Math.round(params.irrational) === 1) {
        return fail(
          `After one turn the point is still ${formatSci(state.closureError, 3)} away from the start.`,
          "Fix: Set irrational to 0. Then ωx : ωy = freqX : freqY, a ratio of integers, and (x(2π), y(2π)) = (x(0), y(0)). The golden ratio ωy/ωx = (1+√5)/2 never closes.",
        );
      }
      if (Math.abs(params.damping) > 1e-8) {
        return fail(
          `The damped curve misses its start by ${formatSci(state.closureError, 3)}.`,
          `Fix: Set damping to 0. A factor e^{−γt} with γ = damping = ${params.damping} shrinks the figure, so it cannot return to (x(0), y(0)) at t = 2π.`,
        );
      }
      return fail(
        `The curve misses its start by ${formatSci(state.closureError, 3)}.`,
        `Fix: Keep freqX and freqY as whole numbers (now ${params.freqX} and ${params.freqY}) and damping at 0, so ωx t and ωy t are multiples of 2π together at t = 2π.`,
      );
    },
  },
  {
    id: "phase-symmetry",
    kind: "symmetry",
    title: "A right-angle phase is a mirror",
    law: "δ = π/2  ⇒  (x(2π − t), y(2π − t)) = (x(t), −y(t))",
    run: ({ params, state }) => {
      const { mirrorError } = symmetryErrors(state.samples);
      const mirror = phaseIsOddMultiple(params.phaseDeg);
      const error = mirror ? mirrorError : state.centralError;
      if (Math.round(params.irrational) === 1) {
        return fail(
          "An irrational ratio is not symmetric on the sample grid.",
          "Fix: Set irrational to 0 so both frequencies are integers. Reflection through the sample at 2π − t lands on another sample only then. The golden ratio ωy/ωx = (1+√5)/2 does not.",
        );
      }
      if (Math.abs(params.damping) > 1e-8) {
        return fail(
          `Damping spoils the mirror by ${formatSci(mirrorError, 3)}.`,
          `Fix: Set damping to 0. The factor e^{−γt} is not even, so (x(2π−t), y(2π−t)) is not the mirror of (x(t), y(t)).`,
        );
      }
      if (!phaseOnLattice(params.phaseDeg)) {
        return fail(
          `The phase ${params.phaseDeg}° leaves a mismatch of ${formatSci(error, 3)}.`,
          "Fix: Set phaseDeg to 90 (or 0, 180, 270). At δ = π/2, x = A cos(ωx t) is even and y = A sin(ωy t) is odd, so the figure reflects through the x-axis. A phase off the right angle does not.",
        );
      }
      return error < 1e-6
        ? pass(`symmetry mismatch ${formatSci(error, 2)}`)
        : fail(
            `The expected symmetry is off by ${formatSci(error, 3)}.`,
            "Fix: Set phaseDeg to 90, irrational to 0, and damping to 0. Then (x(2π−t), y(2π−t)) = (x(t), −y(t)).",
          );
    },
  },
  {
    id: "frequency-ratio",
    kind: "accuracy",
    title: "The crossings count the two frequencies",
    law: "zeros of x : zeros of y = 2 freqX : 2 freqY",
    run: ({ params, state }) => {
      const expectX = 2 * Math.round(params.freqX);
      const expectY = 2 * Math.round(params.freqY);
      const xOk = state.xCrossings === expectX;
      const yOk = state.yCrossings === expectY;
      if (xOk && yOk) return pass(`crossings ${state.xCrossings} : ${state.yCrossings}`);
      if (Math.round(params.irrational) === 1) {
        return fail(
          `The crossings are ${state.xCrossings} : ${state.yCrossings}, not ${expectX} : ${expectY}.`,
          "Fix: Set irrational to 0. Over t ∈ [0, 2π) a coordinate sin(n t + δ) crosses zero 2n times when n is the integer freqX or freqY. The golden ratio is not that integer.",
        );
      }
      return fail(
        `The crossings are ${state.xCrossings} : ${state.yCrossings}, not ${expectX} : ${expectY}.`,
        `Fix: The horizontal crossings equal 2 freqX and the vertical crossings equal 2 freqY. Now freqX=${params.freqX} and freqY=${params.freqY}.`,
      );
    },
  },
  {
    id: "amplitude-bound",
    kind: "divergence",
    title: "The figure stays inside its rectangle",
    law: "|x| ≤ A and |y| ≤ A, and an undamped curve reaches A",
    run: ({ params, state }) => {
      const cap = state.amplitude * (1 + 1e-8);
      if (state.maxAbsX > cap || state.maxAbsY > cap || !Number.isFinite(state.maxAbsX)) {
        return fail(
          "A sample left the rectangle |x|, |y| ≤ A.",
          `Fix: x = A sin(ωx t + δ) cannot exceed the amplitude. Set amplitude to a positive finite value (now ${params.amplitude}).`,
        );
      }
      if (Math.abs(params.damping) > 1e-8) {
        return pass(`damped peak ${formatSci(Math.max(state.maxAbsX, state.maxAbsY), 3)}`);
      }
      if (state.maxAbsX < 0.99 * state.amplitude || state.maxAbsY < 0.99 * state.amplitude) {
        return fail(
          "The undamped curve does not reach its amplitude.",
          "Fix: With damping = 0 the range of sin is the whole of [−1, 1], so the curve must touch |x| = A and |y| = A. Set damping to 0 and keep freqX, freqY at least 1.",
        );
      }
      return pass(`peak ${formatSci(state.maxAbsX, 3)} within A = ${state.amplitude}`);
    },
  },
  {
    id: "crossing-identity",
    kind: "identity",
    title: "The crossing count is the sign changes of the samples",
    law: "crossings(x) reads the stored samples",
    run: ({ state }) => {
      const again = crossings(state.samples.map((sample) => sample.x));
      return again === state.xCrossings
        ? pass(`${again} horizontal crossings`)
        : fail(
            "The stored crossing count does not match the samples.",
            "Fix: Count a zero of x = A sin(ωx t + δ) wherever neighboring samples change sign, including the closing edge from the last sample back to the first.",
          );
    },
  },
];
