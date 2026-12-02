import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, paper, prussian, verdant } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import { pendulumEnergy, type PendulumParams, type PendulumSample, type PendulumState } from "./simulate.js";

export function composePendulum(
  state: PendulumState,
  _params: PendulumParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const items: SceneItem[] = [];
  const xMax = Math.PI + 0.35;
  const yMax = 2.7;
  items.push(
    { op: "line", x1: -xMax, y1: 0, x2: xMax, y2: 0, stroke: mist, width: 1 },
    { op: "line", x1: 0, y1: -yMax, x2: 0, y2: yMax, stroke: mist, width: 1 },
    { op: "line", x1: -Math.PI, y1: -yMax, x2: -Math.PI, y2: yMax, stroke: mist, width: 1.05, dash: [4, 4] },
    { op: "line", x1: Math.PI, y1: -yMax, x2: Math.PI, y2: yMax, stroke: mist, width: 1.05, dash: [4, 4] },
  );
  const upper = state.separatrix.filter((_, index) => index % 2 === 0);
  const lower = state.separatrix.filter((_, index) => index % 2 === 1);
  items.push(branch(upper, oxide, 1.8));
  items.push(branch(lower, oxide, 1.8));
  for (const orbit of state.portrait) {
    const energy = orbit[0] ? pendulumEnergy(orbit[0].theta, orbit[0].omega) : 0;
    const color = energy > 1 ? verdant : prussian;
    for (const line of wrapLines(orbit)) {
      items.push({ op: "polyline", points: line, stroke: color, width: 1.2, opacity: 0.92 });
    }
  }
  for (const line of wrapLines(state.samples)) {
    items.push({ op: "polyline", points: line, stroke: ink, width: 2.1 });
  }
  const here = sampleAt(state.samples, time);
  if (here) {
    const theta = wrapPi(here.theta);
    items.push({ op: "circle", x: theta, y: here.omega, r: 0.09, fill: gilt });
    items.push({ op: "circle", x: theta, y: here.omega, r: 0.04, fill: paper });
  }
  items.push({ op: "circle", x: 0, y: 0, r: 0.07, fill: gilt });
  items.push({ op: "circle", x: Math.PI, y: 0, r: 0.055, fill: "none", stroke: oxide, width: 1.45 });
  items.push({ op: "circle", x: -Math.PI, y: 0, r: 0.055, fill: "none", stroke: oxide, width: 1.45 });
  const bounds = { xMin: -xMax, xMax, yMin: -yMax, yMax };
  const frame = plateFrame("pendulum");
  void stage;
  return {
    main: {
      bounds,
      items,
      labels: [
        cornerLabel(bounds, frame, "separatrix", "sw"),
        cornerLabel(bounds, frame, "this orbit", "ne"),
      ],
    },
    caption: stage.caption,
  };
}

function branch(samples: PendulumSample[], stroke: string, width: number): SceneItem {
  return {
    op: "polyline",
    points: samples.map((sample) => [sample.theta, sample.omega]),
    stroke,
    width,
  };
}

function wrapLines(samples: PendulumSample[]): Array<Array<[number, number]>> {
  const lines: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];
  let prev: number | null = null;
  for (const sample of samples) {
    const theta = wrapPi(sample.theta);
    if (prev !== null && Math.abs(theta - prev) > 2) {
      if (current.length > 1) lines.push(current);
      current = [];
    }
    current.push([theta, sample.omega]);
    prev = theta;
  }
  if (current.length > 1) lines.push(current);
  return lines;
}

function sampleAt(samples: PendulumSample[], time: number): PendulumSample | undefined {
  if (samples.length === 0) return undefined;
  let best = samples[0];
  let bestGap = Infinity;
  for (const sample of samples) {
    const gap = Math.abs(sample.t - time);
    if (gap < bestGap) {
      best = sample;
      bestGap = gap;
    }
  }
  return best;
}

function wrapPi(theta: number): number {
  const turns = (theta + Math.PI) % (2 * Math.PI);
  const positive = turns < 0 ? turns + 2 * Math.PI : turns;
  return positive - Math.PI;
}
