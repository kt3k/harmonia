import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, paper, prussian } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import { twoSlitLaw, type TwoSlitParams, type TwoSlitState } from "./simulate.js";

export function composeTwoSlit(
  state: TwoSlitState,
  params: TwoSlitParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const items: SceneItem[] = [];
  const sMax = state.sMax;
  items.push({ op: "line", x1: 0, y1: 0, x2: 0, y2: 1.05, stroke: mist, width: 1.05, dash: [4, 4] });
  const curve: Array<[number, number]> = [];
  const fill: Array<[number, number]> = [[-sMax, 0]];
  for (let i = 0; i < state.s.length; i++) {
    const s = state.s[i];
    const intensity = state.intensity[i];
    if (s === undefined || intensity === undefined) continue;
    curve.push([s, intensity]);
    fill.push([s, intensity]);
  }
  fill.push([sMax, 0]);
  items.push({ op: "polygon", points: fill, fill: paper });
  items.push({ op: "line", x1: -sMax, y1: 0, x2: sMax, y2: 0, stroke: mist, width: 1.15 });
  const envLine: Array<[number, number]> = state.s.map((s) => [s, envelopeHeight(s, params)]);
  items.push({ op: "polyline", points: envLine, stroke: gilt, width: 1.45, dash: [6, 4] });
  items.push({ op: "polyline", points: curve, stroke: prussian, width: 2.2 });
  const d = Math.max(1, params.slitSeparation);
  for (let m = -8; m <= 8; m++) {
    if (m === 0) continue;
    const s = m / d;
    if (Math.abs(s) > sMax - 0.05) continue;
    const y = twoSlitLaw(s, d, Math.max(0.4, params.slitWidth));
    if (y < 0.04) continue;
    items.push({ op: "circle", x: s, y, r: 0.018, fill: oxide });
  }
  const strip = state.s.filter((_, index) => index % 3 === 0).flatMap((s, index) => {
    const intensity = state.intensity[index * 3] ?? 0;
    if (intensity < 0.04) return [];
    return [{
      x: s,
      y: 1.28,
      r: 0.012 + 0.02 * Math.sqrt(intensity),
      fill: intensity > 0.55 ? ink : prussian,
    }];
  });
  items.push({ op: "dots", points: strip });
  const marker = -sMax + Math.min(1, Math.max(0, time)) * 2 * sMax;
  let markerY = 0;
  let best = Infinity;
  for (let i = 0; i < state.s.length; i++) {
    const s = state.s[i];
    if (s === undefined) continue;
    const gap = Math.abs(s - marker);
    if (gap < best) {
      best = gap;
      markerY = state.intensity[i] ?? 0;
    }
  }
  items.push({ op: "line", x1: marker, y1: 0, x2: marker, y2: 1.36, stroke: oxide, width: 1.35 });
  items.push({ op: "circle", x: marker, y: markerY, r: 0.028, fill: oxide });
  const bounds = { xMin: -sMax - 0.08, xMax: sMax + 0.08, yMin: -0.18, yMax: 1.52 };
  const frame = plateFrame("twoslit", stage.figure?.view);
  void stage;
  return {
    main: {
      bounds,
      items,
      labels: [
        cornerLabel(bounds, frame, "fringes", "sw"),
        cornerLabel(bounds, frame, "envelope", "ne"),
      ],
    },
    caption: stage.caption,
  };
}

function envelopeHeight(s: number, params: TwoSlitParams): number {
  const a = Math.max(0.4, params.slitWidth);
  const u = Math.PI * a * s;
  const sinc = Math.abs(u) < 1e-10 ? 1 : Math.sin(u) / u;
  return sinc * sinc;
}
