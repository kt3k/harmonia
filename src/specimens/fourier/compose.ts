import { GIBBS_CONSTANT } from "../../core/numbers.js";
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
  for (const y of [-amp, 0, amp]) {
    items.push({
      op: "line",
      x1: -Math.PI,
      y1: y,
      x2: Math.PI,
      y2: y,
      stroke: y === 0 ? mist : ink,
      width: y === 0 ? 1 : 0.8,
      opacity: y === 0 ? 0.9 : 0.35,
      dash: y === 0 ? undefined : [2, 4],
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
        width: 1.15,
        dash: [5, 4],
        opacity: 0.95,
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
  items.push({ op: "polyline", points: curve, stroke: prussian, width: 1.7 });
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
    opacity: 0.85,
  });
  const main: Scene = {
    bounds: { xMin: -Math.PI - 0.25, xMax: Math.PI + 0.25, yMin: -yExtent, yMax: yExtent },
    items,
  };
  return {
    main,
    inset: stage.id === "one" ? undefined : coefficientInset(state),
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
    width: 1.05,
    opacity: 0.55,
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
      width: 1,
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
      width: state.harmonics.length > 48 ? 1.4 : 2.4,
    });
  }
  return {
    bounds: { xMin: 0, xMax: highest + 1, yMin: -maxB * 0.15, yMax: maxB * 1.25 },
    items,
  };
}
