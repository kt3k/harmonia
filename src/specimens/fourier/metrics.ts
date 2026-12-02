import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { FourierParams, FourierState } from "./simulate.js";

export function fourierMetrics(state: FourierState, _params: FourierParams): MetricReading[] {
  return [
    { id: "terms", label: "項数", display: String(state.terms), value: state.terms },
    { id: "half", label: "S(π/2)", display: formatFixed(state.atHalfPi, 4), value: state.atHalfPi },
    { id: "overshoot", label: "過衝", display: formatFixed(state.overshoot, 4), value: state.overshoot },
    {
      id: "gibbs",
      label: "ギブズ極限",
      display: formatFixed(state.gibbsConstant, 5),
      value: state.gibbsConstant,
    },
    {
      id: "symmetry",
      label: "対称の破れ",
      display: formatSci(state.symmetryError, 1),
      value: state.symmetryError,
    },
    { id: "energy", label: "Σ b²", display: formatFixed(state.energy, 4), value: state.energy },
  ];
}
