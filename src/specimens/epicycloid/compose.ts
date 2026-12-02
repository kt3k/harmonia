import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, prussian } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import { roulettePoint, type EpicycloidParams, type EpicycloidState } from "./simulate.js";

export function composeEpicycloid(
  state: EpicycloidState,
  params: EpicycloidParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const items: SceneItem[] = [];
  const a = state.a;
  const b = state.b;
  if (state.degenerate) {
    return {
      main: { bounds: { xMin: -1, xMax: 1, yMin: -1, yMax: 1 }, items: [] },
      caption: stage.caption,
    };
  }
  items.push({ op: "circle", x: 0, y: 0, r: a, fill: "none", stroke: mist, width: 1.45 });
  const ghost = state.points.filter((point) => Number.isFinite(point.x)).map((point) => [point.x, point.y] as [number, number]);
  if (ghost.length > 1) items.push({ op: "polyline", points: ghost, stroke: mist, width: 1.25 });
  const shown = state.points.filter((point) => point.theta <= time + 1e-6 && Number.isFinite(point.x));
  if (shown.length > 1) {
    items.push({
      op: "polyline",
      points: shown.map((point) => [point.x, point.y]),
      stroke: prussian,
      width: 2.4,
    });
  }
  const theta = Math.min(Math.max(time, 0), state.points[state.points.length - 1]?.theta ?? 0);
  const centerR = state.outside ? a + b : a - b;
  const cx = centerR * Math.cos(theta);
  const cy = centerR * Math.sin(theta);
  items.push({ op: "circle", x: cx, y: cy, r: Math.abs(b), fill: "none", stroke: gilt, width: 1.7 });
  items.push({ op: "circle", x: a * Math.cos(theta), y: a * Math.sin(theta), r: Math.max(a, b) * 0.02, fill: gilt });
  const pen = roulettePoint(theta, a, b, state.d, state.outside, params.slip);
  items.push({ op: "line", x1: cx, y1: cy, x2: pen.x, y2: pen.y, stroke: oxide, width: 1.45 });
  items.push({ op: "circle", x: pen.x, y: pen.y, r: Math.max(a, b) * 0.028, fill: oxide });
  if (Number.isFinite(state.k) && Math.abs(state.k - Math.round(state.k)) < 1e-6 && Math.abs(params.penRatio - 1) < 1e-6) {
    const k = Math.round(state.k);
    for (let m = 0; m < k; m++) {
      const at = (2 * Math.PI * m) / k;
      const cusp = roulettePoint(at, a, b, state.d, state.outside, params.slip);
      items.push({ op: "circle", x: cusp.x, y: cusp.y, r: Math.max(a, b) * 0.03, fill: ink });
    }
  }
  let reach = Math.abs(a);
  for (const [x, y] of ghost) reach = Math.max(reach, Math.hypot(x, y));
  reach = Math.max(reach, Math.hypot(cx, cy) + Math.abs(b));
  reach *= 1.08;
  const bounds = { xMin: -reach, xMax: reach, yMin: -reach, yMax: reach };
  const frame = plateFrame("epicycloid");
  return {
    main: {
      bounds,
      items,
      labels: [
        cornerLabel(bounds, frame, "rim curve", "sw"),
        cornerLabel(bounds, frame, "roller", "ne"),
      ],
    },
    caption: stage.caption,
  };
}
