import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { PhyllotaxisParams, PhyllotaxisState } from "./simulate.js";

export function phyllotaxisMetrics(state: PhyllotaxisState, params: PhyllotaxisParams): MetricReading[] {
  const families = state.families.length > 0 ? state.families.join(" · ") : "—";
  const scale = params.scale === 0 ? 1 : params.scale;
  return [
    { id: "angle", label: "開度 α", display: `${formatFixed(params.angleDeg, 4)}°`, value: params.angleDeg },
    { id: "families", label: "斜列", display: families, value: state.families[0] ?? 0 },
    {
      id: "separation",
      label: "最小間隔 / c",
      display: formatFixed(state.minSeparation / scale, 3),
      value: state.minSeparation / scale,
    },
    {
      id: "collision",
      label: "重なり",
      display: `${(state.collisionFraction * 100).toFixed(1)}%`,
      value: state.collisionFraction,
    },
    {
      id: "area",
      label: "面積のばらつき",
      display: formatSci(state.areaVariation, 2),
      value: state.areaVariation,
    },
  ];
}
