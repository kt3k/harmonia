/** A drawable plate. Coordinates are mathematical: y increases upward. */

export type Bounds = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

export type Dot = {
  x: number;
  y: number;
  /** Radius in world units. */
  r: number;
  fill: string;
  opacity?: number;
};

export type SceneItem =
  | { op: "dots"; points: Dot[] }
  | {
      op: "polyline";
      points: Array<[number, number]>;
      stroke: string;
      /** Stroke width in CSS pixels. */
      width: number;
      opacity?: number;
      dash?: number[];
      closed?: boolean;
    }
  | {
      op: "circle";
      x: number;
      y: number;
      /** Radius in world units. */
      r: number;
      stroke?: string;
      fill?: string;
      width?: number;
      opacity?: number;
    }
  | {
      op: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      width: number;
      opacity?: number;
      dash?: number[];
    }
  | {
      op: "arrow";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      width: number;
      opacity?: number;
    }
  | {
      op: "polygon";
      points: Array<[number, number]>;
      fill?: string;
      stroke?: string;
      width?: number;
      opacity?: number;
    };

export type SceneLabel = {
  text: string;
  x: number;
  y: number;
  /** Font size in CSS pixels. */
  size: number;
  fill: string;
  anchor?: "start" | "middle" | "end";
};

export type Scene = {
  bounds: Bounds;
  items: SceneItem[];
  /** Optional reading labels. The figure stays free of prose; these name an axis or a mark. */
  labels?: SceneLabel[];
};

export type PlateFigure = {
  main: Scene;
  inset?: Scene;
  /** Small label above the inset. The Fourier plate uses “Coefficients”. */
  insetLabel?: string;
  caption: string;
};

export type Fit = {
  scale: number;
  ox: number;
  oy: number;
};

export function fitWorld(bounds: Bounds, width: number, height: number, pad: number): Fit {
  const worldW = Math.max(bounds.xMax - bounds.xMin, 1e-9);
  const worldH = Math.max(bounds.yMax - bounds.yMin, 1e-9);
  const scale = Math.min((width - 2 * pad) / worldW, (height - 2 * pad) / worldH);
  const drawnW = worldW * scale;
  const drawnH = worldH * scale;
  return {
    scale,
    ox: (width - drawnW) / 2,
    oy: (height - drawnH) / 2,
  };
}

export function boundsFromPoints(
  points: Array<{ x: number; y: number }>,
  marginFrac = 0.08,
): Bounds {
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const p of points) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    xMin = Math.min(xMin, p.x);
    xMax = Math.max(xMax, p.x);
    yMin = Math.min(yMin, p.y);
    yMax = Math.max(yMax, p.y);
  }
  if (!Number.isFinite(xMin)) {
    return { xMin: -1, xMax: 1, yMin: -1, yMax: 1 };
  }
  const dx = Math.max(xMax - xMin, 1e-6);
  const dy = Math.max(yMax - yMin, 1e-6);
  const side = Math.max(dx, dy);
  const cx = (xMin + xMax) / 2;
  const cy = (yMin + yMax) / 2;
  const half = (side * (1 + marginFrac)) / 2;
  return { xMin: cx - half, xMax: cx + half, yMin: cy - half, yMax: cy + half };
}

export function downsample<T>(items: readonly T[], max: number): T[] {
  if (items.length <= max) return items.slice();
  const out: T[] = [];
  const step = (items.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) {
    const item = items[Math.round(i * step)];
    if (item !== undefined) out.push(item);
  }
  return out;
}

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export type SvgOptions = {
  width: number;
  height: number;
  pad?: number;
  background?: string;
};

export function sceneToSvg(scene: Scene, options: SvgOptions): string {
  const pad = options.pad ?? 28;
  const fit = fitWorld(scene.bounds, options.width, options.height, pad);
  const sx = (x: number) => fit.ox + (x - scene.bounds.xMin) * fit.scale;
  const sy = (y: number) => fit.oy + (scene.bounds.yMax - y) * fit.scale;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${options.width}" height="${options.height}" viewBox="0 0 ${options.width} ${options.height}" role="img">`,
  );
  if (options.background) {
    parts.push(
      `<rect width="100%" height="100%" fill="${xmlEscape(options.background)}"/>`,
    );
  }
  for (const item of scene.items) {
    parts.push(itemToSvg(item, sx, sy, fit.scale));
  }
  for (const label of scene.labels ?? []) {
    parts.push(labelToSvg(label, sx, sy));
  }
  parts.push("</svg>");
  return parts.join("");
}

function itemToSvg(
  item: SceneItem,
  sx: (x: number) => number,
  sy: (y: number) => number,
  scale: number,
): string {
  switch (item.op) {
    case "dots": {
      return item.points
        .map((dot) => {
          const opacity = dot.opacity ?? 1;
          return `<circle cx="${sx(dot.x).toFixed(2)}" cy="${sy(dot.y).toFixed(2)}" r="${Math.max(0.4, dot.r * scale).toFixed(2)}" fill="${xmlEscape(dot.fill)}" fill-opacity="${opacity}"/>`;
        })
        .join("");
    }
    case "circle": {
      const attrs = [
        `cx="${sx(item.x).toFixed(2)}"`,
        `cy="${sy(item.y).toFixed(2)}"`,
        `r="${Math.max(0.4, item.r * scale).toFixed(2)}"`,
      ];
      if (item.fill) attrs.push(`fill="${xmlEscape(item.fill)}"`);
      else attrs.push(`fill="none"`);
      if (item.stroke) {
        attrs.push(`stroke="${xmlEscape(item.stroke)}"`);
        attrs.push(`stroke-width="${item.width ?? 1}"`);
      }
      if (item.opacity !== undefined) attrs.push(`opacity="${item.opacity}"`);
      return `<circle ${attrs.join(" ")}/>`;
    }
    case "polyline": {
      if (item.points.length < 2) return "";
      const d = item.points
        .map(([x, y], i) => `${i === 0 ? "M" : "L"}${sx(x).toFixed(2)} ${sy(y).toFixed(2)}`)
        .join(" ");
      const dash = item.dash ? ` stroke-dasharray="${item.dash.join(" ")}"` : "";
      const close = item.closed ? " Z" : "";
      return `<path d="${d}${close}" fill="none" stroke="${xmlEscape(item.stroke)}" stroke-width="${item.width}" stroke-linecap="round" stroke-linejoin="round" opacity="${item.opacity ?? 1}"${dash}/>`;
    }
    case "line": {
      const dash = item.dash ? ` stroke-dasharray="${item.dash.join(" ")}"` : "";
      return `<line x1="${sx(item.x1).toFixed(2)}" y1="${sy(item.y1).toFixed(2)}" x2="${sx(item.x2).toFixed(2)}" y2="${sy(item.y2).toFixed(2)}" stroke="${xmlEscape(item.stroke)}" stroke-width="${item.width}" stroke-linecap="round" opacity="${item.opacity ?? 1}"${dash}/>`;
    }
    case "arrow": {
      const x1 = sx(item.x1);
      const y1 = sy(item.y1);
      const x2 = sx(item.x2);
      const y2 = sy(item.y2);
      const head = arrowHead(x1, y1, x2, y2);
      return `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${xmlEscape(item.stroke)}" stroke-width="${item.width}" stroke-linecap="round" opacity="${item.opacity ?? 1}"/><polygon points="${head}" fill="${xmlEscape(item.stroke)}" opacity="${item.opacity ?? 1}"/>`;
    }
    case "polygon": {
      if (item.points.length < 3) return "";
      const points = item.points.map(([x, y]) => `${sx(x).toFixed(2)},${sy(y).toFixed(2)}`).join(" ");
      const fill = item.fill ? xmlEscape(item.fill) : "none";
      const stroke = item.stroke ? ` stroke="${xmlEscape(item.stroke)}" stroke-width="${item.width ?? 1}"` : "";
      const opacity = item.opacity !== undefined ? ` opacity="${item.opacity}"` : "";
      return `<polygon points="${points}" fill="${fill}"${stroke}${opacity}/>`;
    }
    default: {
      const _exhaustive: never = item;
      return _exhaustive;
    }
  }
}

function labelToSvg(label: SceneLabel, sx: (x: number) => number, sy: (y: number) => number): string {
  const anchor = label.anchor ?? "start";
  return `<text x="${sx(label.x).toFixed(2)}" y="${sy(label.y).toFixed(2)}" font-size="${label.size}" fill="${xmlEscape(label.fill)}" text-anchor="${anchor}" font-family="Palatino, Palatino Linotype, serif">${xmlEscape(label.text)}</text>`;
}

function arrowHead(x1: number, y1: number, x2: number, y2: number): string {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = 9;
  const spread = 0.42;
  const ax = x2 - Math.cos(angle - spread) * len;
  const ay = y2 - Math.sin(angle - spread) * len;
  const bx = x2 - Math.cos(angle + spread) * len;
  const by = y2 - Math.sin(angle + spread) * len;
  return `${x2.toFixed(2)},${y2.toFixed(2)} ${ax.toFixed(2)},${ay.toFixed(2)} ${bx.toFixed(2)},${by.toFixed(2)}`;
}

export function paintScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  width: number,
  height: number,
  options?: { pad?: number; background?: string },
): void {
  const pad = options?.pad ?? 28;
  const fit = fitWorld(scene.bounds, width, height, pad);
  const sx = (x: number) => fit.ox + (x - scene.bounds.xMin) * fit.scale;
  const sy = (y: number) => fit.oy + (scene.bounds.yMax - y) * fit.scale;
  ctx.clearRect(0, 0, width, height);
  if (options?.background) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, width, height);
  }
  for (const item of scene.items) {
    paintItem(ctx, item, sx, sy, fit.scale);
  }
  for (const label of scene.labels ?? []) {
    paintLabel(ctx, label, sx, sy);
  }
}

function paintLabel(
  ctx: CanvasRenderingContext2D,
  label: SceneLabel,
  sx: (x: number) => number,
  sy: (y: number) => number,
): void {
  ctx.save();
  ctx.fillStyle = label.fill;
  ctx.font = `${label.size}px Palatino, "Palatino Linotype", serif`;
  ctx.textAlign = label.anchor === "middle" ? "center" : label.anchor === "end" ? "right" : "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(label.text, sx(label.x), sy(label.y));
  ctx.restore();
}

function paintItem(
  ctx: CanvasRenderingContext2D,
  item: SceneItem,
  sx: (x: number) => number,
  sy: (y: number) => number,
  scale: number,
): void {
  ctx.save();
  switch (item.op) {
    case "dots": {
      for (const dot of item.points) {
        ctx.globalAlpha = dot.opacity ?? 1;
        ctx.beginPath();
        ctx.fillStyle = dot.fill;
        ctx.arc(sx(dot.x), sy(dot.y), Math.max(0.4, dot.r * scale), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "circle": {
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.beginPath();
      ctx.arc(sx(item.x), sy(item.y), Math.max(0.4, item.r * scale), 0, Math.PI * 2);
      if (item.fill) {
        ctx.fillStyle = item.fill;
        ctx.fill();
      }
      if (item.stroke) {
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = item.width ?? 1;
        ctx.stroke();
      }
      break;
    }
    case "polyline": {
      if (item.points.length < 2) break;
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.beginPath();
      const first = item.points[0];
      if (!first) break;
      ctx.moveTo(sx(first[0]), sy(first[1]));
      for (let i = 1; i < item.points.length; i++) {
        const p = item.points[i];
        if (!p) continue;
        ctx.lineTo(sx(p[0]), sy(p[1]));
      }
      if (item.closed) ctx.closePath();
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = item.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (item.dash) ctx.setLineDash(item.dash);
      ctx.stroke();
      break;
    }
    case "line": {
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.beginPath();
      ctx.moveTo(sx(item.x1), sy(item.y1));
      ctx.lineTo(sx(item.x2), sy(item.y2));
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = item.width;
      ctx.lineCap = "round";
      if (item.dash) ctx.setLineDash(item.dash);
      ctx.stroke();
      break;
    }
    case "arrow": {
      ctx.globalAlpha = item.opacity ?? 1;
      const x1 = sx(item.x1);
      const y1 = sy(item.y1);
      const x2 = sx(item.x2);
      const y2 = sy(item.y2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = item.width;
      ctx.lineCap = "round";
      ctx.stroke();
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const len = 9;
      const spread = 0.42;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(angle - spread) * len, y2 - Math.sin(angle - spread) * len);
      ctx.lineTo(x2 - Math.cos(angle + spread) * len, y2 - Math.sin(angle + spread) * len);
      ctx.closePath();
      ctx.fillStyle = item.stroke;
      ctx.fill();
      break;
    }
    case "polygon": {
      if (item.points.length < 3) break;
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.beginPath();
      const first = item.points[0];
      if (!first) break;
      ctx.moveTo(sx(first[0]), sy(first[1]));
      for (let i = 1; i < item.points.length; i++) {
        const p = item.points[i];
        if (!p) continue;
        ctx.lineTo(sx(p[0]), sy(p[1]));
      }
      ctx.closePath();
      if (item.fill) {
        ctx.fillStyle = item.fill;
        ctx.fill();
      }
      if (item.stroke) {
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = item.width ?? 1;
        ctx.stroke();
      }
      break;
    }
    default: {
      const _exhaustive: never = item;
      void _exhaustive;
    }
  }
  ctx.restore();
}
