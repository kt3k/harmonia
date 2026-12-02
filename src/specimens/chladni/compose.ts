import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, oxide, prussian } from "../../core/palette.js";
import type { PlateFigure, SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { ChladniParams, ChladniState } from "./simulate.js";

const EDGES: Array<Array<[number, number]>> = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [[3, 0], [1, 2]],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[0, 2]],
  [[0, 1], [2, 3]],
  [[1, 2]],
  [[3, 1]],
  [[0, 1]],
  [[0, 3]],
  [],
];

export function composeChladni(
  state: ChladniState,
  _params: ChladniParams,
  stage: Stage,
  time: number,
): PlateFigure {
  const n = state.resolution;
  const span = n + 1;
  const at = (i: number, j: number) => state.values[j * span + i] ?? 0;
  const breathe = Math.cos(Number.isFinite(time) ? time : 0);
  const items: SceneItem[] = [];
  items.push({
    op: "polyline",
    points: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    stroke: ink,
    width: 2.05,
    closed: true,
  });
  const belly: Array<{ x: number; y: number; r: number; fill: string; opacity?: number }> = [];
  const step = 3;
  for (let j = step; j < n; j += step) {
    for (let i = step; i < n; i += step) {
      const u = at(i, j) * breathe;
      if (Math.abs(u) < 0.08) continue;
      belly.push({
        x: i / n,
        y: j / n,
        r: 0.0035 + Math.min(0.012, Math.abs(u) * 0.006),
        fill: u > 0 ? prussian : oxide,
        opacity: 0.9,
      });
    }
  }
  if (belly.length > 0) items.push({ op: "dots", points: belly });
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const corners = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      let code = 0;
      for (let bit = 0; bit < 4; bit++) if ((corners[bit] ?? 0) > 0) code |= 1 << bit;
      const pairs = EDGES[code] ?? [];
      for (const [e0, e1] of pairs) {
        const p = edgePoint(i, j, n, corners, e0);
        const q = edgePoint(i, j, n, corners, e1);
        if (nearRim(p) && nearRim(q)) continue;
        items.push({ op: "line", x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: ink, width: 1.4 });
      }
    }
  }
  if (stage.figure?.guides) {
    items.push({ op: "line", x1: 0, y1: 0, x2: 1, y2: 1, stroke: gilt, width: 1.15, dash: [5, 4] });
  }
  const bounds = { xMin: -0.08, xMax: 1.08, yMin: -0.08, yMax: 1.08 };
  const frame = plateFrame("chladni");
  const labels = [cornerLabel(bounds, frame, "nodes", "sw")];
  if (stage.figure?.guides) labels.push(cornerLabel(bounds, frame, "mirror", "ne"));
  return {
    main: { bounds, items, labels },
    caption: stage.caption,
  };
}

function nearRim(point: [number, number]): boolean {
  const edge = 0.018;
  return point[0] < edge || point[0] > 1 - edge || point[1] < edge || point[1] > 1 - edge;
}

function edgePoint(i: number, j: number, n: number, corners: number[], edge: number): [number, number] {
  const ends: Array<[number, number, number, number]> = [
    [0, 1, i, j],
    [1, 2, i + 1, j],
    [3, 2, i, j + 1],
    [0, 3, i, j],
  ];
  const spec = ends[edge] ?? ends[0];
  if (!spec) return [0, 0];
  const [c0, c1, ox, oy] = spec;
  const v0 = corners[c0] ?? 0;
  const v1 = corners[c1] ?? 0;
  const t = v0 === v1 ? 0.5 : v0 / (v0 - v1);
  if (edge === 0) return [(ox + t) / n, oy / n];
  if (edge === 1) return [ox / n, (oy + t) / n];
  if (edge === 2) return [(ox + t) / n, oy / n];
  return [ox / n, (oy + t) / n];
}
