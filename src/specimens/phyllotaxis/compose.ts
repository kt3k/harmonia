import { oxide, prussian, mixHex, gilt, verdant } from "../../core/palette.js";
import { cornerLabel, plateFrame } from "../../core/labels.js";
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
    pushParastichies(items, state, points);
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
  const bounds = boundsFromPoints(state.points, 0.1);
  const frame = plateFrame("phyllotaxis");
  const named = stage.figure?.guides ? "parastichies" : "primordia";
  return {
    main: {
      bounds,
      items,
      labels: [cornerLabel(bounds, frame, named, "sw")],
    },
    caption: stage.caption,
  };
}

function pushParastichies(
  items: SceneItem[],
  state: PhyllotaxisState,
  points: PhyllotaxisState["points"],
): void {
  const families: SceneItem[][] = [[], []];
  state.families.forEach((step, index) => {
    const bucket = families[index];
    if (!bucket) return;
    for (let start = 0; start < step; start++) {
      const line: Array<[number, number]> = [];
      for (let i = start; i < points.length; i += step) {
        const point = points[i];
        if (point) line.push([point.x, point.y]);
      }
      if (line.length > 3) bucket.push({ op: "polyline", points: line, stroke: prussian, width: 1.5 });
    }
  });
  const drawn = families.filter((family) => family.length > 0);
  if (drawn.length >= 2) {
    const styles = [
      { stroke: prussian, width: 2.2 },
      { stroke: oxide, width: 1.5 },
    ];
    drawn.forEach((family, index) => {
      const style = styles[index] ?? styles[0];
      if (!style) return;
      for (const item of family) {
        if (item.op !== "polyline") continue;
        items.push({ op: "polyline", points: item.points, stroke: style.stroke, width: style.width });
      }
    });
    return;
  }
  for (const family of drawn) {
    for (const item of family) {
      if (item.op !== "polyline") continue;
      items.push({ op: "polyline", points: item.points, stroke: prussian, width: 1.5, dash: [4, 3] });
    }
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}
