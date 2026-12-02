import { gilt, ink, mist, oxide, prussian } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import { CHAOS_ONSET, PERIOD_TWO_END, logisticMap, periodTwoPoints, type LogisticParams, type LogisticState } from "./simulate.js";

export function composeLogistic(
  state: LogisticState,
  params: LogisticParams,
  stage: Stage,
  time: number,
): PlateFigure {
  if (stage.figure?.view === "wide") return diagram(state, params, stage, time);
  return cobweb(state, params, stage, time);
}

function cobweb(state: LogisticState, params: LogisticParams, stage: Stage, time: number): PlateFigure {
  const r = params.r;
  const items: SceneItem[] = [];
  const parabola: Array<[number, number]> = [];
  for (let i = 0; i <= 80; i++) {
    const x = i / 80;
    parabola.push([x, logisticMap(r, x)]);
  }
  items.push({ op: "line", x1: 0, y1: 0, x2: 1.05, y2: 1.05, stroke: mist, width: 1.1 });
  items.push({ op: "polyline", points: parabola, stroke: prussian, width: 1.7 });
  const steps = Math.max(1, Math.round((state.cobweb.length - 1) * clamp01(time)));
  const stair: Array<[number, number]> = [];
  const x0 = state.cobweb[0] ?? params.x0;
  stair.push([x0, 0]);
  for (let i = 0; i < steps; i++) {
    const x = state.cobweb[i];
    const y = state.cobweb[i + 1];
    if (x === undefined || y === undefined) break;
    stair.push([x, y]);
    stair.push([y, y]);
  }
  if (stair.length > 1) items.push({ op: "polyline", points: stair, stroke: oxide, width: 1.35 });
  items.push({ op: "circle", x: state.fixedPoint, y: state.fixedPoint, r: 0.018, fill: gilt });
  const pair = periodTwoPoints(r);
  if (pair && r > 3) {
    for (const x of pair) items.push({ op: "circle", x, y: x, r: 0.014, fill: "none", stroke: ink, width: 1.2 });
  }
  void stage;
  const hi = Math.max(1.08, r / 4 + 0.08);
  return {
    main: { bounds: { xMin: -0.06, xMax: 1.08, yMin: -0.08, yMax: hi }, items },
    caption: stage.caption,
  };
}

function diagram(state: LogisticState, params: LogisticParams, stage: Stage, time: number): PlateFigure {
  const items: SceneItem[] = [];
  const reveal = 2.45 + clamp01(time) * (4 - 2.45);
  const dots = [];
  for (let i = 0; i < state.diagramR.length; i++) {
    const r = state.diagramR[i];
    const x = state.diagramX[i];
    if (r === undefined || x === undefined || r > reveal) continue;
    dots.push({ x: r, y: x, r: 0.0042, fill: prussian, opacity: 0.85 });
  }
  if (dots.length > 0) items.push({ op: "dots", points: dots });
  if (stage.figure?.guides) {
    for (const r of [3, PERIOD_TWO_END, CHAOS_ONSET]) {
      items.push({ op: "line", x1: r, y1: -0.02, x2: r, y2: 1.02, stroke: mist, width: 1, dash: [4, 4] });
    }
  }
  items.push({ op: "line", x1: params.r, y1: -0.02, x2: params.r, y2: 1.02, stroke: gilt, width: 1.4 });
  for (const x of state.attractor.slice(-8)) {
    if (x > -0.05 && x < 1.05) items.push({ op: "circle", x: params.r, y: x, r: 0.012, fill: oxide });
  }
  return {
    main: { bounds: { xMin: 2.38, xMax: 4.06, yMin: -0.06, yMax: 1.06 }, items },
    caption: stage.caption,
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}
