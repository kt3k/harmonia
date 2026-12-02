import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { ChladniParams, ChladniState } from "./simulate.js";

export function chladniMetrics(state: ChladniState, _params: ChladniParams): MetricReading[] {
  return [
    { id: "modes", label: "Indices m, n", display: `${state.m}, ${state.n}`, value: state.m },
    { id: "lambda", label: "Eigenvalue λ", display: formatFixed(state.lambda, 2), value: state.lambda },
    { id: "alpha", label: "Weight α", display: formatFixed(state.alpha, 2), value: state.alpha },
    { id: "symmetry", label: "Mirror mismatch", display: formatSci(state.symmetryError, 2), value: state.symmetryError },
    { id: "norm", label: "∫ u²", display: formatFixed(state.norm, 4), value: state.norm },
    { id: "foreign", label: "Foreign tone", display: formatFixed(state.contamination, 2), value: state.contamination },
  ];
}
