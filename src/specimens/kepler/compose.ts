import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, oxide, paper, prussian, verdant } from "../../core/palette.js";
import { boundsFromPoints, type PlateFigure, type SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { KeplerParams, KeplerState } from "./simulate.js";
import type { BodySample } from "../../core/integrate.js";

const SLICES = 8;

export function composeKepler(
  state: KeplerState,
  _params: KeplerParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const items: SceneItem[] = [];
  const samples = state.samples.filter((sample) => Math.hypot(sample.x, sample.y) < 6);
  const intervals = Math.max(1, samples.length - 1);
  const chunk = Math.floor(intervals / SLICES);
  const here = sampleAt(samples, time);
  const active = here ? Math.min(SLICES - 1, Math.floor((here.t / state.period) * SLICES)) : 0;
  if (chunk >= 2) {
    for (let s = 0; s < SLICES; s++) {
      const start = s * chunk;
      const end = Math.min(samples.length - 1, start + chunk);
      const polygon: Array<[number, number]> = [[0, 0]];
      for (let i = start; i <= end; i++) {
        const sample = samples[i];
        if (sample) polygon.push([sample.x, sample.y]);
      }
      polygon.push([0, 0]);
      const fill = s % 2 === 0 ? oxide : prussian;
      items.push({
        op: "polygon",
        points: polygon,
        fill,
        opacity: s === active ? 1 : 0.78,
      });
    }
  }
  if (samples.length > 1) {
    items.push({
      op: "polyline",
      points: samples.map((sample) => [sample.x, sample.y]),
      stroke: verdant,
      width: 2.2,
    });
  }
  items.push({ op: "circle", x: 0, y: 0, r: 0.045, fill: gilt });
  if (here) {
    items.push({ op: "line", x1: 0, y1: 0, x2: here.x, y2: here.y, stroke: gilt, width: 1.55 });
    items.push({ op: "circle", x: here.x, y: here.y, r: 0.05, fill: oxide });
    items.push({ op: "circle", x: here.x, y: here.y, r: 0.022, fill: paper });
  }
  const cloud = samples.map((sample) => ({ x: sample.x, y: sample.y }));
  if (cloud.length === 0) cloud.push({ x: 0, y: 0 }, { x: 1, y: 0 });
  const bounds = boundsFromPoints(cloud, 0.2);
  const frame = plateFrame("kepler");
  void stage;
  return {
    main: {
      bounds,
      items,
      labels: [cornerLabel(bounds, frame, "equal areas", "sw")],
    },
    caption: stage.caption,
  };
}

function sampleAt(samples: BodySample[], time: number): BodySample | undefined {
  let best: BodySample | undefined;
  let gap = Infinity;
  for (const sample of samples) {
    const distance = Math.abs(sample.t - time);
    if (distance < gap) {
      best = sample;
      gap = distance;
    }
  }
  return best;
}
