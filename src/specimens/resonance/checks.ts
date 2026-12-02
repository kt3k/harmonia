import { fail, pass } from "../../core/check.js";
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
    title: "同じ初期条件から同じ軌跡が出る",
    law: "積分は種を持たない決定的写像",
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
        ? pass(`終端 (${formatSci(a.x, 4)}, ${formatSci(a.y, 4)}) は再実行と一致`)
        : fail(
            "同じパラメータで軌跡が一致しません。",
            "Fix: 中心力の積分に乱数や可変な時間刻みの曖昧さを入れないでください。初期条件は近点 x=a(1−e), v=√(GM(1+e)/(a(1−e))) です。",
          );
    },
  },
  {
    id: "energy-conservation",
    kind: "conservation",
    title: "ハミルトニアンが保存する",
    law: hamiltonian,
    run: ({ params, state }) => {
      if (state.diverged || !Number.isFinite(state.energyDrift)) {
        return fail(
          "エネルギーを測る前に軌道が発散しました。",
          `Fix: 時間発展が発散しています。forceExponent=${params.forceExponent}、integrator=${integratorName(params)}、stepsPerPeriod=${Math.round(params.stepsPerPeriod)}。加速度は a=−GM r/|r|^{α+1} です。α=2、integrator=0（velocity Verlet）、stepsPerPeriod≥1000 に戻してください。`,
        );
      }
      if (state.energyDrift <= 2e-4) {
        return pass(`|ΔH|/|H| = ${formatSci(state.energyDrift, 2)}`);
      }
      if (Math.round(params.integrator) === 1) {
        return fail(
          `エネルギー相対誤差 ${formatSci(state.energyDrift, 3)} が許容 2×10⁻⁴ を超えました。`,
          `Fix: integrator=1 は陽的 Euler 法で、ハミルトニアン ${hamiltonian} を保存しません。integrator=0（velocity Verlet）にしてください。測定された相対ドリフトは ${formatSci(state.energyDrift, 3)} です。`,
        );
      }
      return fail(
        `エネルギー相対誤差 ${formatSci(state.energyDrift, 3)}。`,
        `Fix: stepsPerPeriod=${Math.round(params.stepsPerPeriod)} では刻みが粗く、${hamiltonian} の相対誤差が ${formatSci(state.energyDrift, 3)} です。stepsPerPeriod を 1000 以上、integrator=0 にしてください。`,
      );
    },
  },
  {
    id: "angular-momentum",
    kind: "conservation",
    title: "角運動量が保存する",
    law: "L = x v_y − y v_x",
    run: ({ params, state }) => {
      if (state.angularDrift <= 1e-6) return pass(`|ΔL|/|L| = ${formatSci(state.angularDrift, 2)}`);
      return fail(
        `角運動量の相対誤差 ${formatSci(state.angularDrift, 3)}。`,
        `Fix: 中心力 a=−GM r/|r|^{α+1} は角運動量 L=x v_y−y v_x を保存しますが、integrator=${integratorName(params)} の離散化がそれを破っています（相対誤差 ${formatSci(state.angularDrift, 3)}）。integrator=0（velocity Verlet）にしてください。`,
      );
    },
  },
  {
    id: "runge-lenz",
    kind: "symmetry",
    title: "Runge–Lenz ベクトルが近点を保持する",
    law: "A = (v × L) / GM − r̂ は α = 2 で保存",
    run: ({ params, state }) => {
      const drift = state.rungeLenzDrift;
      if (Math.abs(params.forceExponent - 2) > 1e-9) {
        return fail(
          `|ΔA| = ${formatSci(drift, 3)}。力の指数は ${params.forceExponent}。`,
          `Fix: forceExponent=${params.forceExponent} では加速度 a=−GM r/|r|^{α+1} が逆二乗則 a=−GM r/|r|^3 ではありません。Runge–Lenz ベクトル A=(v×L)/GM−r̂ が保存されるのは forceExponent=2 のときだけです。測定 |ΔA|=${formatSci(drift, 3)}。`,
        );
      }
      if (drift <= 1e-3) return pass(`|ΔA| = ${formatSci(drift, 2)}`);
      return fail(
        `|ΔA| = ${formatSci(drift, 3)} が許容 10⁻³ を超えました。`,
        `Fix: A=(v×L)/GM−r̂ のドリフトが ${formatSci(drift, 3)} です。integrator=${integratorName(params)}、stepsPerPeriod=${Math.round(params.stepsPerPeriod)}。forceExponent=2 の velocity Verlet（integrator=0）で stepsPerPeriod≥1000 にしてください。陽的 Euler は近点を回します。`,
      );
    },
  },
  {
    id: "orbit-closure",
    kind: "accuracy",
    title: "一周期後に位置が戻る",
    law: "r(T) = r(0),  T = 2π √(a³/GM)",
    run: ({ params, state }) => {
      if (state.closureError <= 5e-3) return pass(`|r(T)−r(0)|/a = ${formatSci(state.closureError, 2)}`);
      if (Math.abs(params.forceExponent - 2) > 1e-9) {
        return fail(
          `一周期後のずれは a の ${formatSci(state.closureError, 3)} 倍です。`,
          `Fix: forceExponent=${params.forceExponent} では軌道がケプラー周期 T=2π√(a³/GM) で閉じません（位置のずれ ${formatSci(state.closureError, 3)} a）。閉じるのは逆二乗則 forceExponent=2 だけです。`,
        );
      }
      return fail(
        `一周期後のずれは a の ${formatSci(state.closureError, 3)} 倍です。`,
        `Fix: 数値軌道が T=2π√(a³/GM) で閉じていません（ずれ ${formatSci(state.closureError, 3)} a）。integrator=0、stepsPerPeriod≥1000、forceExponent=2 にしてください。陽的 Euler（integrator=1）は螺旋を描きます。`,
      );
    },
  },
  {
    id: "analytic-agreement",
    kind: "accuracy",
    title: "軌跡がケプラー楕円と一致する",
    law: "x = a (cos E − e),  y = a √(1−e²) sin E",
    run: ({ params, state }) => {
      if (state.analyticRms <= 5e-3 && Math.abs(params.forceExponent - 2) < 1e-9) {
        return pass(`RMS / a = ${formatSci(state.analyticRms, 2)}`);
      }
      return fail(
        `解析的な楕円との RMS 誤差は a の ${formatSci(state.analyticRms, 3)} 倍です。`,
        `Fix: サンプルがケプラー楕円 x=a(cos E−e), y=a√(1−e²) sin E から外れています（RMS ${formatSci(state.analyticRms, 3)} a）。この恒等式は forceExponent=2 とシンプレクティックな刻み integrator=0 を必要とします。いま forceExponent=${params.forceExponent}、integrator=${integratorName(params)}、stepsPerPeriod=${Math.round(params.stepsPerPeriod)}。`,
      );
    },
  },
  {
    id: "kepler-third",
    kind: "identity",
    title: "動径周期がケプラーの第三法則と一致する",
    law: "T = 2π √(a³/GM)",
    run: ({ params, state }) => {
      const err = Math.abs(state.periodRatio - 1);
      if (err <= 0.008) return pass(`T_measured / T = ${formatSci(state.periodRatio, 4)}`);
      return fail(
        `測定周期はケプラー周期の ${formatSci(state.periodRatio, 4)} 倍です。`,
        `Fix: 近点から近点までの時間が T=2π√(a³/GM) と一致しません（比 ${formatSci(state.periodRatio, 4)}）。forceExponent=${params.forceExponent} は逆二乗の α=2 から外れているか、integrator=${integratorName(params)} の刻み stepsPerPeriod=${Math.round(params.stepsPerPeriod)} が粗すぎます。`,
      );
    },
  },
  {
    id: "no-divergence",
    kind: "divergence",
    title: "軌道が有限半径に留まる",
    law: "|r| は有界",
    run: ({ params, state }) => {
      if (!state.diverged && state.maxRadius < 8 * state.semiMajor && state.samples.every((sample) => Number.isFinite(sample.x) && Number.isFinite(sample.y))) {
        return pass(`max |r| = ${formatSci(state.maxRadius, 3)} a`);
      }
      return fail(
        `max |r| = ${formatSci(state.maxRadius, 3)}。軌道は発散しました。`,
        `Fix: 時間発展が発散しています（max |r|=${formatSci(state.maxRadius, 3)}）。forceExponent=${params.forceExponent}、integrator=${integratorName(params)}、stepsPerPeriod=${Math.round(params.stepsPerPeriod)}。加速度 a=−GM r/|r|^{α+1} に対し、α=2 の velocity Verlet に戻してください。`,
      );
    },
  },
  {
    id: "resonance-lock",
    kind: "identity",
    title: "3:2 の共鳴引数が停留する",
    law: "σ = 2 λ₁ − 3 λ₂,  a₂/a₁ = (3/2)^{2/3}",
    run: ({ params, state }) => {
      if (state.pair.sigmaDrift <= 1e-6) return pass(`max |σ| = ${formatSci(state.pair.sigmaDrift, 2)} rad`);
      return fail(
        `共鳴引数は ${formatSci(state.pair.sigmaDrift, 4)} rad まで動きました。`,
        `Fix: resonanceDetune=${params.resonanceDetune} は外側の半長軸を a₂=a₁·(3/2)^{2/3}·(1+δ) にずらします。3:2 共鳴では δ=0 であり、σ=2λ₁−3λ₂ は定数です。いま |σ| は ${formatSci(state.pair.sigmaDrift, 4)} rad まで動いています。resonanceDetune=0 に戻してください。`,
      );
    },
  },
  {
    id: "relative-closure",
    kind: "symmetry",
    title: "相対軌道が一筆で閉じる",
    law: "r₂(t) − r₁(t) は超周期で閉じる",
    run: ({ params, state }) => {
      if (state.pair.relativeClosure <= 1e-4) {
        return pass(`|Δr_rel| = ${formatSci(state.pair.relativeClosure, 2)}`);
      }
      return fail(
        `相対軌道の端のずれは ${formatSci(state.pair.relativeClosure, 4)}。`,
        `Fix: r₂−r₁ が超周期で閉じていません（ずれ ${formatSci(state.pair.relativeClosure, 4)}）。閉じるのは a₂/a₁=(3/2)^{2/3}、すなわち resonanceDetune=0 のときです。いま δ=${params.resonanceDetune}。`,
      );
    },
  },
];
