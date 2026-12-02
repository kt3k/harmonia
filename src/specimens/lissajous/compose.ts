import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, mist, oxide, prussian } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { LissajousParams, LissajousState } from "./simulate.js";

export function composeLissajous(
  state: LissajousState,
  _params: LissajousParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const amp = state.amplitude;
  const items: SceneItem[] = [];
  items.push(
    { op: "line", x1: -amp * 1.15, y1: 0, x2: amp * 1.15, y2: 0, stroke: mist, width: 1 },
    { op: "line", x1: 0, y1: -amp * 1.15, x2: 0, y2: amp * 1.15, stroke: mist, width: 1 },
  );
  items.push({
    op: "polyline",
    points: [
      [-amp, -amp],
      [amp, -amp],
      [amp, amp],
      [-amp, amp],
    ],
    stroke: gilt,
    width: 1.15,
    dash: [5, 4],
    closed: true,
  });
  const ghost = state.samples.map((sample) => [sample.x, sample.y] as [number, number]);
  items.push({ op: "polyline", points: ghost, stroke: mist, width: 1.25 });
  const shown = state.samples.filter((sample) => sample.t <= time + 1e-9);
  if (shown.length > 1) {
    items.push({
      op: "polyline",
      points: shown.map((sample) => [sample.x, sample.y]),
      stroke: prussian,
      width: 2.4,
    });
  }
  const here = shown[shown.length - 1] ?? state.samples[0];
  if (here) {
    items.push({ op: "circle", x: here.x, y: here.y, r: amp * 0.035, fill: oxide });
  }
  if (stage.figure?.guides) {
    for (const sample of state.samples) {
      if (Math.abs(sample.x) < amp * 0.02) {
        items.push({ op: "circle", x: sample.x, y: sample.y, r: amp * 0.02, fill: gilt });
      }
    }
  }
  const pad = amp * 1.35;
  const bounds = { xMin: -pad, xMax: pad, yMin: -pad, yMax: pad };
  const frame = plateFrame("lissajous");
  return {
    main: {
      bounds,
      items,
      labels: [
        cornerLabel(bounds, frame, "trace", "sw"),
        cornerLabel(bounds, frame, "square", "ne"),
      ],
    },
    caption: stage.caption,
  };
}
