import { gilt, mist, oxide, paper, prussian, verdant } from "../../core/palette.js";
import { downsample, type PlateFigure, type SceneItem } from "../../core/scene.js";
import { keplerState, rungeLenz } from "../../core/integrate.js";
import type { Stage } from "../types.js";
import { sampleTrajectory, type ResonanceParams, type ResonanceState } from "./simulate.js";

export function composeResonance(
  state: ResonanceState,
  params: ResonanceParams,
  stage: Stage,
  time: number,
): PlateFigure {
  if (stage.figure?.view === "pair") return composePair(state, stage, time);
  return composeOrbit(state, params, stage, time);
}

function composeOrbit(state: ResonanceState, params: ResonanceParams, stage: Stage, time: number): PlateFigure {
  const items: SceneItem[] = [];
  const showReference = Math.abs(params.forceExponent - 2) > 1e-9 || Math.round(params.integrator) === 1;
  if (showReference) {
    const reference: Array<[number, number]> = [];
    const e = Math.min(0.8, Math.max(0, params.eccentricity));
    for (let i = 0; i <= 240; i++) {
      const sample = keplerState(state.semiMajor, e, state.gm, (state.period * i) / 240);
      reference.push([sample.x, sample.y]);
    }
    items.push({ op: "polyline", points: reference, stroke: mist, width: 1.2, dash: [4, 4], opacity: 0.95 });
  }
  const trail = downsample(
    state.samples.filter((sample) => Math.hypot(sample.x, sample.y) < 7),
    900,
  );
  items.push({
    op: "polyline",
    points: trail.map((sample) => [sample.x, sample.y]),
    stroke: state.diverged ? oxide : prussian,
    width: 2.2,
  });
  const here = sampleTrajectory(state.samples, finiteTime(time, state));
  const eccentricity = Math.min(0.8, Math.max(0, params.eccentricity));
  if (here) {
    if (eccentricity > 0.05) {
      const vector = rungeLenz(here, state.gm);
      const mag = Math.hypot(vector.x, vector.y);
      const dirX = mag > 1e-6 ? vector.x / mag : 1;
      const dirY = mag > 1e-6 ? vector.y / mag : 0;
      items.push({
        op: "arrow",
        x1: 0,
        y1: 0,
        x2: dirX * 0.92,
        y2: dirY * 0.92,
        stroke: oxide,
        width: 2.4,
      });
      items.push({
        op: "circle",
        x: state.semiMajor * (1 - eccentricity),
        y: 0,
        r: 0.035,
        fill: "none",
        stroke: gilt,
        width: 1.2,
      });
    }
    items.push({ op: "circle", x: here.x, y: here.y, r: 0.055, fill: oxide });
    items.push({ op: "circle", x: here.x, y: here.y, r: 0.022, fill: paper });
  }
  items.push({ op: "circle", x: 0, y: 0, r: 0.07, fill: gilt });
  const finite = trail.length > 0 ? trail : [{ x: 0, y: 0 }];
  let xMin = -1.7;
  let xMax = 1.7;
  let yMin = -1.7;
  let yMax = 1.7;
  for (const sample of finite) {
    xMin = Math.min(xMin, sample.x);
    xMax = Math.max(xMax, sample.x);
    yMin = Math.min(yMin, sample.y);
    yMax = Math.max(yMax, sample.y);
  }
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;
  const half = Math.max(xMax - xMin, yMax - yMin) * 0.62;
  return {
    main: {
      bounds: { xMin: cx - half, xMax: cx + half, yMin: cy - half, yMax: cy + half },
      items,
    },
    caption: stage.caption,
  };
}

function composePair(state: ResonanceState, stage: Stage, time: number): PlateFigure {
  const pair = state.pair;
  const t = positiveMod(finiteTime(time, { samples: [{ t: 0 }, { t: pair.superPeriod }] }), pair.superPeriod);
  const sample = samplePair(pair.samples, t);
  const items: SceneItem[] = [];
  items.push({ op: "circle", x: 0, y: 0, r: pair.a1, fill: "none", stroke: mist, width: 1.6 });
  items.push({ op: "circle", x: 0, y: 0, r: pair.a2, fill: "none", stroke: mist, width: 1.6 });
  items.push({ op: "circle", x: 0, y: 0, r: 0.06, fill: gilt });
  if (sample) {
    items.push({
      op: "line",
      x1: sample.x1,
      y1: sample.y1,
      x2: sample.x2,
      y2: sample.y2,
      stroke: mist,
      width: 1,
      opacity: 0.8,
    });
    items.push({ op: "circle", x: sample.x1, y: sample.y1, r: 0.055, fill: oxide });
    items.push({ op: "circle", x: sample.x2, y: sample.y2, r: 0.05, fill: verdant });
  }
  const shift = 3.55;
  const relScale = 0.5;
  const relative = pair.samples.map((point): [number, number] => [point.xr * relScale + shift, point.yr * relScale]);
  items.push({
    op: "polyline",
    points: [
      [shift - 1.55, -1.55],
      [shift + 1.55, -1.55],
      [shift + 1.55, 1.55],
      [shift - 1.55, 1.55],
    ],
    closed: true,
    stroke: mist,
    width: 1,
    opacity: 0.8,
  });
  items.push({ op: "polyline", points: relative, stroke: prussian, width: 2.1 });
  if (sample) {
    items.push({
      op: "circle",
      x: sample.xr * relScale + shift,
      y: sample.yr * relScale,
      r: 0.05,
      fill: oxide,
    });
  }
  return {
    main: {
      bounds: { xMin: -2.15, xMax: shift + 1.9, yMin: -2.05, yMax: 2.05 },
      items,
    },
    caption: stage.caption,
  };
}

function samplePair(
  samples: ResonanceState["pair"]["samples"],
  t: number,
): ResonanceState["pair"]["samples"][number] | undefined {
  if (samples.length === 0) return undefined;
  let best = samples[0];
  let bestD = Infinity;
  for (const sample of samples) {
    const d = Math.abs(sample.t - t);
    if (d < bestD) {
      best = sample;
      bestD = d;
    }
  }
  return best;
}

function finiteTime(time: number, state: { samples: Array<{ t: number }> }): number {
  if (!Number.isFinite(time)) return 0;
  const last = state.samples[state.samples.length - 1];
  if (!last) return 0;
  return Math.min(Math.max(time, 0), last.t);
}

function positiveMod(value: number, modulus: number): number {
  if (!(modulus > 0)) return 0;
  const m = value % modulus;
  return m < 0 ? m + modulus : m;
}
