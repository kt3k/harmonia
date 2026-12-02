import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { PhyllotaxisParams, PhyllotaxisState } from "./simulate.js";

export function phyllotaxisMetrics(state: PhyllotaxisState, params: PhyllotaxisParams): MetricReading[] {
  const families = state.families.length > 0 ? state.families.join(" · ") : "—";
  const scale = params.scale === 0 ? 1 : params.scale;
  return [
    { id: "angle", label: "Divergence α", display: `${formatFixed(params.angleDeg, 4)}°`, value: params.angleDeg },
    { id: "families", label: "Parastichies", display: families, value: state.families[0] ?? 0 },
    {
      id: "separation",
      label: "Min. spacing / c",
      display: formatFixed(state.minSeparation / scale, 3),
      value: state.minSeparation / scale,
    },
    {
      id: "collision",
      label: "Overlap",
      display: `${(state.collisionFraction * 100).toFixed(1)}%`,
      value: state.collisionFraction,
    },
    {
      id: "area",
      label: "Area scatter",
      display: formatSci(state.areaVariation, 2),
      value: state.areaVariation,
    },
  ];
}
