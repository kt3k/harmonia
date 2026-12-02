import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { PendulumParams, PendulumState } from "./simulate.js";

export function pendulumMetrics(state: PendulumState, params: PendulumParams): MetricReading[] {
  const energy = state.energy0;
  const regime = energy > 1.001 ? "rotation" : energy > 0.98 ? "separatrix" : "libration";
  return [
    { id: "energy", label: "Energy E", display: formatFixed(energy, 4), value: energy },
    { id: "drift", label: "Energy drift", display: formatSci(state.energyDrift, 2), value: state.energyDrift },
    { id: "period", label: "Period T", display: formatFixed(state.measuredPeriod, 3), value: state.measuredPeriod },
    { id: "elliptic", label: "4 K(k)", display: formatFixed(state.expectedPeriod, 3), value: state.expectedPeriod },
    { id: "regime", label: "Regime", display: regime, value: energy },
    { id: "angle", label: "Release", display: `${formatFixed(params.thetaDeg, 1)}°`, value: params.thetaDeg },
  ];
}
