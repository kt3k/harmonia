import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { ResonanceParams, ResonanceState } from "./simulate.js";

export function resonanceMetrics(state: ResonanceState, _params: ResonanceParams): MetricReading[] {
  return [
    { id: "energy", label: "|ΔH|/|H|", display: formatSci(state.energyDrift, 2), value: state.energyDrift },
    { id: "angular", label: "|ΔL|/|L|", display: formatSci(state.angularDrift, 2), value: state.angularDrift },
    { id: "runge", label: "|ΔA|", display: formatSci(state.rungeLenzDrift, 2), value: state.rungeLenzDrift },
    { id: "closure", label: "Closure error", display: formatSci(state.closureError, 2), value: state.closureError },
    { id: "period", label: "Period ratio", display: formatFixed(state.periodRatio, 4), value: state.periodRatio },
    { id: "sigma", label: "Max |σ|", display: `${formatSci(state.pair.sigmaDrift, 2)} rad`, value: state.pair.sigmaDrift },
  ];
}
