import { cornerLabel, plateFrame } from "../../core/labels.js";
import { gilt, ink, mist, oxide, prussian, verdant } from "../../core/palette.js";
import { boundsFromPoints, type PlateFigure, type SceneItem } from "../../core/scene.js";
import type { Stage } from "../types.js";
import type { WallpaperParams, WallpaperState } from "./simulate.js";

const COLORS = [prussian, oxide, verdant, gilt];

export function composeWallpaper(
  state: WallpaperState,
  _params: WallpaperParams,
  stage: Stage,
  _time: number,
): PlateFigure {
  const items: SceneItem[] = [];
  if (stage.figure?.guides) {
    const [ax, ay] = state.latticeA;
    const [bx, by] = state.latticeB;
    const cells = 2;
    for (let j = -cells; j < cells; j++) {
      for (let i = -cells; i < cells; i++) {
        const ox = i * ax + j * bx;
        const oy = i * ay + j * by;
        items.push({
          op: "polyline",
          points: [
            [ox, oy],
            [ox + ax, oy + ay],
            [ox + ax + bx, oy + ay + by],
            [ox + bx, oy + by],
          ],
          stroke: mist,
          width: 1.05,
          closed: true,
        });
      }
    }
    if (state.spec.mirrors) {
      const reach = cells + 0.15;
      const angles = state.spec.hex ? [0, 30, 60, 90, 120, 150] : [0, 45, 90, 135];
      for (const degree of angles) {
        const angle = (degree * Math.PI) / 180;
        items.push({
          op: "line",
          x1: -reach * Math.cos(angle),
          y1: -reach * Math.sin(angle),
          x2: reach * Math.cos(angle),
          y2: reach * Math.sin(angle),
          stroke: gilt,
          width: 1.15,
          dash: [5, 4],
        });
      }
    }
  }
  for (const triangle of state.triangles) {
    items.push({
      op: "polygon",
      points: triangle.corners,
      fill: COLORS[triangle.element % COLORS.length] ?? prussian,
    });
    items.push({
      op: "polyline",
      points: triangle.corners,
      stroke: ink,
      width: 0.9,
      opacity: 0.55,
      closed: true,
    });
  }
  const corners = state.triangles.flatMap((triangle) => triangle.corners.map(([x, y]) => ({ x, y })));
  const bounds = boundsFromPoints(corners, 0.16);
  const frame = plateFrame("wallpaper");
  const labels = [cornerLabel(bounds, frame, "motif", "sw")];
  if (stage.figure?.guides && state.spec.mirrors) labels.push(cornerLabel(bounds, frame, "mirrors", "ne"));
  return {
    main: { bounds, items, labels },
    caption: stage.caption,
  };
}
