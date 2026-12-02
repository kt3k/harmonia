import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { KeplerParams, KeplerState } from "./simulate.js";

export function keplerMetrics(state: KeplerState, _params: KeplerParams): MetricReading[] {
  const b = Math.sqrt(Math.max(0, 1 - state.eccentricity * state.eccentricity));
  return [
    { id: "eccentricity", label: "Eccentricity e", display: formatFixed(state.eccentricity, 3), value: state.eccentricity },
    { id: "areas", label: "Sector scatter", display: formatSci(state.areaSpread, 2), value: state.areaSpread },
    { id: "sector", label: "Mean sector", display: formatSci(state.meanSlice, 3), value: state.meanSlice },
    { id: "ellipse", label: "π a b / 8", display: formatSci(state.keplerSlice, 3), value: state.keplerSlice },
    { id: "angular", label: "ΔL / L", display: formatSci(state.angularDrift, 2), value: state.angularDrift },
    { id: "energy", label: "ΔH / H", display: formatSci(state.energyDrift, 2), value: state.energyDrift },
    { id: "visviva", label: "Vis-viva error", display: formatSci(state.visVivaError, 2), value: state.visVivaError },
    { id: "axis", label: "Semi-minor b", display: formatFixed(b, 3), value: b },
  ];
}
