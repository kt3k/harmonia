import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import { PERIOD_TWO_END, type LogisticParams, type LogisticState } from "./simulate.js";

export function logisticMetrics(state: LogisticState, _params: LogisticParams): MetricReading[] {
  const tail = state.attractor.slice(-12).filter((value) => Number.isFinite(value));
  const period = estimatePeriod(tail);
  return [
    { id: "r", label: "Parameter r", display: formatFixed(state.r, 4), value: state.r },
    { id: "fixed", label: "Fixed point x*", display: formatFixed(state.fixedPoint, 4), value: state.fixedPoint },
    { id: "slope", label: "|2 − r|", display: formatFixed(state.fixedSlope, 3), value: state.fixedSlope },
    { id: "period", label: "Attractor period", display: period, value: tail.length },
    { id: "lyapunov", label: "Lyapunov λ", display: formatFixed(state.lyapunov, 4), value: state.lyapunov },
    { id: "window", label: "Period-2 ends", display: formatFixed(PERIOD_TWO_END, 4), value: PERIOD_TWO_END },
  ];
}

function estimatePeriod(values: number[]): string {
  const unique: number[] = [];
  for (const value of values) {
    if (!unique.some((item) => Math.abs(item - value) < 2e-3)) unique.push(value);
  }
  if (unique.length === 0) return "—";
  if (unique.length > 8) return "chaotic";
  return String(unique.length);
}
