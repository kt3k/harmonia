import { fail, pass } from "../../core/check.js";
import { GIBBS_CONSTANT, formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { classicalCoefficient, type FourierParams, type FourierState } from "./simulate.js";

const gibbsOvershoot = GIBBS_CONSTANT - 1;

function classical(params: FourierParams): boolean {
  return Math.round(params.harmonicMode) === 0 && Math.round(params.sigma) === 0 && Math.abs(params.decay - 1) < 1e-9;
}

function coefficientFix(params: FourierParams): string {
  return `Fix: 矩形波の係数は b_n = 4/(π n)（n が奇数）、0（n が偶数）です。いま harmonicMode=${Math.round(params.harmonicMode)}、sigma=${Math.round(params.sigma)}、decay=${params.decay}。古典的部分和は harmonicMode=0、sigma=0、decay=1 で、S_N(x)=(4/π) Σ_{k=0}^{N-1} sin((2k+1)x)/(2k+1)。σ 因子 sinc(n/(N+1)) はギブズ過衝を消し、偶数次は対称性 f(π−x)=f(x) を壊します。`;
}

export const fourierChecks: Array<CheckDef<FourierParams, FourierState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "同じ項数から同じ部分和が出る",
    law: "S_N はパラメータだけの関数",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed) as FourierState;
      const same = again.atHalfPi === state.atHalfPi && again.energy === state.energy && again.peakY === state.peakY;
      return same
        ? pass("S(π/2)、山の高さ、Σ b² は再実行と一致")
        : fail(
            "同じパラメータで部分和が一致しません。",
            "Fix: フーリエ部分和に乱数を入れないでください。b_n は n と harmonicMode、sigma、decay、amplitude だけで決まります。",
          );
    },
  },
  {
    id: "coefficient-law",
    kind: "identity",
    title: "係数が矩形波の法則と一致する",
    law: "b_n = 4/(π n)（n 奇数）、0（n 偶数）",
    run: ({ params, state }) => {
      if (!classical(params)) {
        return fail(
          `係数則から外れています（harmonicMode=${Math.round(params.harmonicMode)}, sigma=${Math.round(params.sigma)}, decay=${params.decay}）。`,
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
        : fail(`係数のずれは ${formatSci(worst)}。`, coefficientFix(params));
    },
  },
  {
    id: "reflection-symmetry",
    kind: "symmetry",
    title: "f(π − x) = f(x) が部分和に残る",
    law: "S(π − x) − S(x) = 0",
    run: ({ params, state }) => {
      return state.symmetryError < 1e-8
        ? pass(`max |S(π−x)−S(x)| = ${formatSci(state.symmetryError, 2)}`)
        : fail(
            `反射対称性の破れは ${formatSci(state.symmetryError, 4)}。`,
            `Fix: 偶数次の正弦が f(π−x)=f(x) を壊しています（測定値 ${formatSci(state.symmetryError, 4)}）。harmonicMode=0 として b_n = 4/(π n) を奇数 n だけに残してください。いま harmonicMode=${Math.round(params.harmonicMode)} です。`,
          );
    },
  },
  {
    id: "leibniz-point",
    kind: "accuracy",
    title: "x = π/2 でライプニッツ級数に一致する",
    law: "S_N(π/2) = (4/π) Σ (−1)^k/(2k+1)",
    run: ({ params, state }) => {
      const terms = Math.max(1, Math.round(params.terms));
      let sum = 0;
      for (let k = 0; k < terms; k++) sum += ((k % 2 === 0 ? 1 : -1) / (2 * k + 1));
      const expected = params.amplitude * (4 / Math.PI) * sum;
      const err = Math.abs(state.atHalfPi - expected);
      if (!classical(params) || err > 1e-8) {
        return fail(
          `S(π/2) = ${formatFixed(state.atHalfPi, 6)}、ライプニッツ和は ${formatFixed(expected, 6)}。`,
          `Fix: x=π/2 の部分和は (4A/π) Σ_{k=0}^{N-1} (−1)^k/(2k+1) です（A=amplitude）。ずれ ${formatSci(err)}。harmonicMode=0、sigma=0、decay=1 の奇数次に戻してください。`,
        );
      }
      if (terms >= 40 && Math.abs(state.atHalfPi - params.amplitude) > 0.02) {
        return fail(
          `N=${terms} でも S(π/2) が振幅から ${formatSci(Math.abs(state.atHalfPi - params.amplitude))} 離れています。`,
          "Fix: 不連続から離れた x=π/2 では部分和は振幅 A に近づきます。terms を 40 以上にし、係数を 4A/(π n) の奇数次にしてください。",
        );
      }
      return pass(`S(π/2) = ${formatFixed(state.atHalfPi, 6)}`);
    },
  },
  {
    id: "gibbs-overshoot",
    kind: "identity",
    title: "過衝がギブズ定数に達し、消えない",
    law: "lim max S = (2/π) Si(π)",
    run: ({ params, state }) => {
      const target = params.amplitude * GIBBS_CONSTANT;
      const gap = Math.abs(state.peakY - target);
      const overshoot = state.peakY - params.amplitude;
      if (!classical(params) || Math.round(params.terms) < 40 || gap > 0.004 * Math.max(1, Math.abs(params.amplitude)) || overshoot < 0.12 * params.amplitude) {
        return fail(
          `最初の山は ${formatFixed(state.peakY, 5)}、ギブズ極限は ${formatFixed(target, 5)}、過衝は ${formatFixed(overshoot, 5)}。`,
          `Fix: 過衝 peak−A = ${formatFixed(overshoot, 5)} がギブズ定数 (2/π)Si(π)−1 ≈ ${formatFixed(gibbsOvershoot, 6)} に乗っていません。terms=${Math.round(params.terms)}、sigma=${Math.round(params.sigma)}、decay=${params.decay}、harmonicMode=${Math.round(params.harmonicMode)}。terms≥40、sigma=0、decay=1、harmonicMode=0 の部分和 (4/π)Σ sin((2k+1)x)/(2k+1) にしてください。σ 因子は山を消します。`,
        );
      }
      return pass(`山 ${formatFixed(state.peakY, 5)}、極限 ${formatFixed(target, 5)}、x=${formatFixed(state.peakX, 4)}`);
    },
  },
  {
    id: "parseval-energy",
    kind: "conservation",
    title: "係数のエネルギーがパーセバルの部分和と一致する",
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
          `Σ b² = ${formatFixed(state.energy, 6)}、奇数次の部分和は ${formatFixed(expected, 6)}、全エネルギーは ${formatFixed(full, 4)}。`,
          `Fix: 矩形波のパーセバル等式は Σ_{n odd} [4A/(π n)]² = 2 A² です。測定 Σ b²=${formatFixed(state.energy, 5)} は奇数次の打ち切り ${formatFixed(expected, 5)} と一致しません。harmonicMode=0、sigma=0、decay=1 に戻してください。`,
        );
      }
      return pass(`Σ b² = ${formatFixed(state.energy, 6)} / ${formatFixed(full, 4)}`);
    },
  },
  {
    id: "bounded",
    kind: "divergence",
    title: "部分和が発散しない",
    law: "|S_N| はギブズ定数のオーダーに留まる",
    run: ({ params, state }) => {
      const finite = state.ys.every((value) => Number.isFinite(value));
      const limit = 4 * Math.max(1, Math.abs(params.amplitude));
      if (!finite || state.maxAbs > limit) {
        return fail(
          `max |S| = ${formatSci(state.maxAbs, 4)}。`,
          `Fix: 部分和の最大絶対値 ${formatSci(state.maxAbs, 4)} が発散しています。decay=${params.decay} は b_n ∝ n^{−decay} の指数で、矩形波は decay=1（b_n=4/(π n)）です。decay<1 では項が減衰せず、和が板の外へ出ます。`,
        );
      }
      return pass(`max |S| = ${formatFixed(state.maxAbs, 4)}`);
    },
  },
];
