import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { LissajousParams, LissajousState } from "./simulate.js";

export function lissajousMetrics(state: LissajousState, params: LissajousParams): MetricReading[] {
  const ratio = Math.round(params.irrational) === 1 ? "1 : φ" : `${Math.round(params.freqX)} : ${Math.round(params.freqY)}`;
  return [
    { id: "ratio", label: "Frequency ratio", display: ratio, value: state.omegaY / state.omegaX },
    { id: "phase", label: "Phase δ", display: `${formatFixed(params.phaseDeg, 1)}°`, value: params.phaseDeg },
    { id: "closure", label: "Closure error", display: formatSci(state.closureError, 2), value: state.closureError },
    { id: "symmetry", label: "Mirror mismatch", display: formatSci(state.mirrorError, 2), value: state.mirrorError },
    { id: "crossings", label: "Crossings x:y", display: `${state.xCrossings} : ${state.yCrossings}`, value: state.xCrossings },
    { id: "energy", label: "Energy drift", display: formatSci(state.energyError, 2), value: state.energyError },
  ];
}
