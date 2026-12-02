import { GIBBS_CONSTANT } from "../../core/numbers.js";
import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, prussian } from "../../core/palette.js";
import type { PlateFigure, Scene, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { FourierParams, FourierState } from "./simulate.js";

export function composeFourier(
  state: FourierState,
  params: FourierParams,
  stage: Stage,
  _time: number,
): PlateFigure {
  const amp = Math.max(Math.abs(params.amplitude), 0.25);
  const yExtent = Math.min(7, Math.max(1.85 * amp, state.maxAbs * 1.08));
  const items: SceneItem[] = [];
  items.push({
    op: "line",
    x1: -Math.PI,
    y1: 0,
    x2: Math.PI,
    y2: 0,
    stroke: mist,
    width: 1.1,
  });
  for (const y of [-amp, amp]) {
    items.push({
      op: "line",
      x1: -Math.PI,
      y1: y,
      x2: Math.PI,
      y2: y,
      stroke: ink,
      width: 0.9,
      dash: [2, 5],
      opacity: 0.55,
    });
  }
  if (stage.figure?.gibbs) {
    const g = Math.sign(amp) * GIBBS_CONSTANT * params.amplitude;
    for (const y of [g, -g]) {
      items.push({
        op: "line",
        x1: -Math.PI,
        y1: y,
        x2: Math.PI,
        y2: y,
        stroke: gilt,
        width: 1.25,
        dash: [5, 4],
      });
    }
  }
  items.push(stepWave(params.amplitude));
  const curve: Array<[number, number]> = [];
  for (let i = 0; i < state.xs.length; i++) {
    const x = state.xs[i];
    const y = state.ys[i];
    if (x === undefined || y === undefined) continue;
    curve.push([x, y]);
  }
  items.push({ op: "polyline", points: curve, stroke: prussian, width: 2.3 });
  items.push({
    op: "circle",
    x: state.peakX,
    y: state.peakY,
    r: 0.045 * amp,
    fill: oxide,
  });
  items.push({
    op: "circle",
    x: -state.peakX,
    y: -state.peakY,
    r: 0.045 * amp,
    fill: oxide,
  });
  const bounds = { xMin: -Math.PI - 0.25, xMax: Math.PI + 0.25, yMin: -yExtent, yMax: yExtent };
  const frame = plateFrame("fourier");
  const main: Scene = {
    bounds,
    items,
    labels: [
      cornerLabel(bounds, frame, "partial sum", "sw"),
      cornerLabel(bounds, frame, "square wave", "ne"),
    ],
  };
  return {
    main,
    inset: stage.id === "one" ? undefined : coefficientInset(state),
    insetLabel: "Coefficients",
    caption: stage.caption,
  };
}

function stepWave(amplitude: number): SceneItem {
  const a = amplitude;
  return {
    op: "polyline",
    points: [
      [-Math.PI, -a],
      [-0.02, -a],
      [-0.02, a],
      [Math.PI, a],
    ],
    stroke: oxide,
    width: 1.35,
    dash: [7, 4],
  };
}

function coefficientInset(state: FourierState): Scene {
  const highest = state.harmonics[state.harmonics.length - 1] ?? 1;
  let maxB = 0.1;
  for (const b of state.coefficients) maxB = Math.max(maxB, Math.abs(b));
  const items: SceneItem[] = [
    {
      op: "line",
      x1: 0,
      y1: 0,
      x2: highest + 1,
      y2: 0,
      stroke: mist,
      width: 1.1,
    },
  ];
  for (let i = 0; i < state.harmonics.length; i++) {
    const n = state.harmonics[i];
    const b = state.coefficients[i];
    if (n === undefined || b === undefined) continue;
    items.push({
      op: "line",
      x1: n,
      y1: 0,
      x2: n,
      y2: b,
      stroke: n % 2 === 0 ? oxide : prussian,
      width: state.harmonics.length > 48 ? 1.6 : 2.6,
    });
  }
  return {
    bounds: { xMin: 0, xMax: highest + 1, yMin: -maxB * 0.15, yMax: maxB * 1.25 },
    items,
  };
}
