import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, prussian, verdant } from "../../core/palette.js";
import { boundsFromPoints, type PlateFigure, type SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { AnalemmaParams, AnalemmaState } from "./simulate.js";

const MONTHS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

export function composeAnalemma(
  state: AnalemmaState,
  params: AnalemmaParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const xScale = 18;
  const yScale = 26;
  const X = (minutes: number) => minutes / xScale;
  const Y = (degrees: number) => degrees / yScale;
  const items: SceneItem[] = [];
  items.push({ op: "line", x1: -1.15, y1: 0, x2: 1.15, y2: 0, stroke: mist, width: 1 });
  const eps = params.obliquityDeg;
  items.push(
    { op: "line", x1: -1.15, y1: Y(eps), x2: 1.15, y2: Y(eps), stroke: gilt, width: 1.2, dash: [6, 4] },
    { op: "line", x1: -1.15, y1: Y(-eps), x2: 1.15, y2: Y(-eps), stroke: gilt, width: 1.2, dash: [6, 4] },
  );
  const curve = state.days.map((day) => [X(day.eot), Y(day.declination)] as [number, number]);
  items.push({ op: "polyline", points: curve, stroke: prussian, width: 2.3 });
  for (const month of MONTHS) {
    const day = nearest(state, month);
    if (!day) continue;
    items.push({ op: "circle", x: X(day.eot), y: Y(day.declination), r: 0.028, fill: oxide });
  }
  const sunDay = nearest(state, clamp01(time) * state.year);
  if (sunDay) {
    items.push({ op: "circle", x: X(sunDay.eot), y: Y(sunDay.declination), r: 0.055, fill: gilt });
    items.push({ op: "circle", x: X(sunDay.eot), y: Y(sunDay.declination), r: 0.028, fill: ink });
  }
  const cloud = curve.map(([x, y]) => ({ x, y }));
  cloud.push({ x: -1.15, y: Y(eps) }, { x: 1.15, y: Y(-eps) });
  const bounds = boundsFromPoints(cloud, 0.14);
  const showParts = stage.id === "parts";
  if (showParts) {
    const span = bounds.xMax - bounds.xMin;
    bounds.xMax += span * 0.55;
  }
  const frame = plateFrame("analemma");
  return {
    main: {
      bounds,
      items,
      labels: [
        cornerLabel(bounds, frame, "analemma", "sw"),
        cornerLabel(bounds, frame, "solstice", "ne"),
      ],
    },
    inset: showParts ? components(state) : undefined,
    insetLabel: "Equation of time",
    caption: stage.caption,
  };
}

function components(state: AnalemmaState): PlateFigure["inset"] {
  const items: SceneItem[] = [];
  items.push({ op: "line", x1: 0, y1: 0, x2: state.year, y2: 0, stroke: mist, width: 1 });
  items.push({
    op: "polyline",
    points: state.days.map((day) => [day.day, day.eccPart]),
    stroke: oxide,
    width: 1.3,
  });
  items.push({
    op: "polyline",
    points: state.days.map((day) => [day.day, day.oblPart]),
    stroke: verdant,
    width: 1.3,
  });
  items.push({
    op: "polyline",
    points: state.days.map((day) => [day.day, day.eot]),
    stroke: prussian,
    width: 1.6,
  });
  return {
    bounds: { xMin: -8, xMax: state.year + 8, yMin: -22, yMax: 22 },
    items,
  };
}

function nearest(state: AnalemmaState, day: number) {
  let best = state.days[0];
  let gap = Infinity;
  for (const sample of state.days) {
    const distance = Math.abs(sample.day - day);
    if (distance < gap) {
      best = sample;
      gap = distance;
    }
  }
  return best;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
