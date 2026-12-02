import { formatFixed, formatSci } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { WallpaperParams, WallpaperState } from "./simulate.js";

export function wallpaperMetrics(state: WallpaperState, _params: WallpaperParams): MetricReading[] {
  return [
    { id: "group", label: "Group", display: state.spec.name, value: state.spec.id },
    { id: "turn", label: "Turn", display: `${formatFixed((state.theta * 180) / Math.PI, 1)}°`, value: (state.theta * 180) / Math.PI },
    { id: "twoCos", label: "2 cos θ", display: formatFixed(state.twoCos, 4), value: state.twoCos },
    { id: "rotation", label: "Rotation mismatch", display: formatSci(state.rotationMismatch, 2), value: state.rotationMismatch },
    { id: "mirror", label: "Mirror mismatch", display: formatSci(state.mirrorMismatch, 2), value: state.mirrorMismatch },
    { id: "order", label: "Order error", display: formatSci(state.orderError, 2), value: state.orderError },
    { id: "copies", label: "Copies", display: String(state.triangles.length), value: state.triangles.length },
    { id: "motif", label: "Motif scale", display: formatFixed(state.motifScale, 2), value: state.motifScale },
  ];
}
