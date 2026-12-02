import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { EpicycloidParams, EpicycloidState } from "./simulate.js";

export function epicycloidMetrics(state: EpicycloidState, _params: EpicycloidParams): MetricReading[] {
  const family = state.outside ? "epicycloid" : "hypocycloid";
  return [
    { id: "family", label: "Family", display: family, value: state.kind },
    { id: "ratio", label: "Ratio a/b", display: formatFixed(state.k, 3), value: state.k },
    { id: "cusps", label: "Cusps", display: String(state.cuspCount), value: state.cuspCount },
    { id: "length", label: "Arc length", display: formatFixed(state.arcLength, 2), value: state.arcLength },
    { id: "expected", label: "8(a ± b)", display: formatFixed(state.expectedLength, 2), value: state.expectedLength },
    { id: "closure", label: "Closure error", display: formatSci(state.closureError, 2), value: state.closureError },
  ];
}
