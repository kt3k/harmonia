import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { TwoSlitParams, TwoSlitState } from "./simulate.js";

export function twoSlitMetrics(state: TwoSlitState, params: TwoSlitParams): MetricReading[] {
  return [
    { id: "spacing", label: "Spacing 1/d", display: formatFixed(state.predictedSpacing, 4), value: state.predictedSpacing },
    { id: "measured", label: "Measured spacing", display: formatFixed(state.measuredSpacing, 4), value: state.measuredSpacing },
    { id: "central", label: "I(0)", display: formatFixed(state.central, 3), value: state.central },
    { id: "dark", label: "First dark I", display: formatSci(state.firstDark, 2), value: state.firstDark },
    { id: "bright", label: "First bright I", display: formatFixed(state.firstBright, 3), value: state.firstBright },
    { id: "symmetry", label: "Left-right error", display: formatSci(state.symmetryError, 2), value: state.symmetryError },
    { id: "phase", label: "Slit phase", display: `${formatFixed(params.slitPhaseDeg, 1)}°`, value: params.slitPhaseDeg },
  ];
}
