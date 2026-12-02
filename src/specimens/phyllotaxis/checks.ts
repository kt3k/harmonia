import { fail, pass } from "../../core/check.js";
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
    title: "同じ種から同じ点列が出る",
    law: "simulate(params, seed) は純粋関数",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = JSON.stringify(state.points) === JSON.stringify(again.points);
      return same
        ? pass(`seed=${seed} で ${state.points.length} 点は再実行と一致`)
        : fail(
            "同じパラメータと種で点列が一致しません。",
            "Fix: 葉序の点列に乱数や時計を入れないでください。θ_n = n α、r_n = c n^β は種にも時刻にも依りません。",
          );
    },
  },
  {
    id: "radial-identity",
    kind: "identity",
    title: "座標が半径則と一致する",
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
            `点 ${worstI} の位置が r = c n^β から ${formatSci(worst)} ずれています。`,
            `Fix: 点 ${worstI} は r = scale · n^radialExponent = ${params.scale} · ${worstI}^${params.radialExponent} に置いてください。測定誤差は ${formatSci(worst)} です。`,
          );
    },
  },
  {
    id: "golden-angle",
    kind: "symmetry",
    title: "開度が黄金角である",
    law: "α = π(3−√5)",
    run: ({ state }) => {
      const step = state.points[1]?.theta ?? Number.NaN;
      const err = Math.abs(step - GOLDEN_ANGLE);
      return err < 1e-8
        ? pass(`θ_1 = ${formatSci(step, 6)} rad`)
        : fail(
            `隣接点の角度は ${formatSci(step, 6)} rad で、黄金角 π(3−√5) ≈ ${formatSci(GOLDEN_ANGLE, 6)} ではありません。`,
            `Fix: angleDeg を (3−√5)×180 ≈ ${goldenDeg} にしてください。いまの開度は一周の有理比に近いか、黄金角から外れています。θ_n = n π(3−√5) が葉序の開度です。`,
          );
    },
  },
  {
    id: "equal-area",
    kind: "identity",
    title: "各点が同じ面積を占める",
    law: "π(r_{n+1}² − r_n²) = π c²",
    run: ({ params, state }) => {
      return state.areaVariation < 1e-6
        ? pass(`環面積の相対ばらつき ${formatSci(state.areaVariation, 2)}`)
        : fail(
            `環面積の相対ばらつきが ${formatSci(state.areaVariation, 3)} です。`,
            `Fix: radialExponent=${params.radialExponent} では π(r_{n+1}²−r_n²) が一定ではありません。radialExponent=1/2 とすると r_n=c√n で、差は π c²（c=scale=${params.scale}）になります。`,
          );
    },
  },
  {
    id: "angular-uniqueness",
    kind: "divergence",
    title: "点が同じ射線に重ならない",
    law: "nα mod 2π は n ごとに異なる",
    run: ({ params, state }) => {
      return state.collisionFraction < 0.02
        ? pass(`重なり率 ${(state.collisionFraction * 100).toFixed(2)}%`)
        : fail(
            `点の ${(state.collisionFraction * 100).toFixed(1)}% が、他の点と同じ角度に載っています。`,
            `Fix: angleDeg=${params.angleDeg} は円周の有理比に近く、点列が数本の腕に潰れます。angleDeg=(3−√5)×180≈${goldenDeg}（黄金角 π(3−√5)）に戻してください。`,
          );
    },
  },
  {
    id: "fibonacci-parastichy",
    kind: "symmetry",
    title: "斜列が連続するフィボナッチ数である",
    law: "最近接点の番号差 ∈ {F_k, F_{k+1}}",
    run: ({ params, state }) => {
      if (params.count < 180) {
        return fail(
          `count=${Math.round(params.count)} では斜列を安定して数えられません。`,
          "Fix: count を 200 以上にしてください。斜列数は黄金角 α=π(3−√5) と r_n=c√n の下で、連続するフィボナッチ数になります。",
        );
      }
      if (familiesAreConsecutiveFibonacci(state.families)) {
        return pass(`斜列 ${state.families.join(" · ")}`);
      }
      const shown = state.families.length > 0 ? state.families.join(", ") : "（検出できず）";
      return fail(
        `最近接点の番号差は [${shown}] で、連続するフィボナッチ数ではありません。`,
        `Fix: 斜列が F_k と F_{k+1} になるのは黄金角だけです。angleDeg=(3−√5)×180≈${goldenDeg}、radialExponent=1/2、count≥200 にしてください。いまの開度は angleDeg=${params.angleDeg} です。`,
      );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "座標が有限である",
    law: "すべての点で x, y, r が有限",
    run: ({ state }) => {
      const bad = state.points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.r));
      return bad
        ? fail(
            "非有限の座標があります。",
            "Fix: r_n = scale · n^radialExponent が発散しています。radialExponent を 1/2、scale を正の有限値に戻してください。",
          )
        : pass(`${state.points.length} 点は有限`);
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
