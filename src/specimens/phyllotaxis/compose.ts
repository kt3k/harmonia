import { gilt, mixHex, oxide, prussian, verdant } from "../../core/palette.js";
import { boundsFromPoints, type PlateFigure, type SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import { familiesAreConsecutiveFibonacci, type PhyllotaxisParams, type PhyllotaxisState } from "./simulate.js";

export function composePhyllotaxis(
  state: PhyllotaxisState,
  params: PhyllotaxisParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const growth = stage.playback === "growth" ? clamp01(time) : 1;
  const visible = Math.max(2, Math.round(state.points.length * growth));
  const points = state.points.slice(0, visible);
  const items: SceneItem[] = [];
  if (stage.figure?.guides && familiesAreConsecutiveFibonacci(state.families)) {
    const colors = [prussian, oxide];
    state.families.forEach((step, index) => {
      const color = colors[index] ?? prussian;
      for (let start = 0; start < step; start++) {
        const line: Array<[number, number]> = [];
        for (let i = start; i < points.length; i += step) {
          const point = points[i];
          if (point) line.push([point.x, point.y]);
        }
        if (line.length > 3) {
          items.push({ op: "polyline", points: line, stroke: color, width: 1.15, opacity: 0.55 });
        }
      }
    });
  }
  const packed = state.minSeparation * 0.42;
  const rad = Math.min(params.scale * 0.72, Math.max(params.scale * 0.2, packed));
  items.push({
    op: "dots",
    points: points.map((point) => ({
      x: point.x,
      y: point.y,
      r: rad,
      fill: mixHex(verdant, gilt, point.i / Math.max(1, state.points.length - 1)),
    })),
  });
  return {
    main: { bounds: boundsFromPoints(state.points, 0.1), items },
    caption: stage.caption,
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}
