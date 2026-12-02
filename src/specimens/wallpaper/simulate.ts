export type WallpaperParams = {
  /** 0 p4m, 1 p6m, 2 p3. */
  group: number;
  /** Degrees added to the group's rotation. Zero is the crystallographic angle. */
  angleErrorDeg: number;
  /** 0 as the group requires, 1 rotations only, 2 force a mirror onto every group. */
  mirrorMode: number;
  petal: number;
  cells: number;
};

export type WallpaperPoint = {
  x: number;
  y: number;
  i: number;
  j: number;
  element: number;
};

export type WallpaperTriangle = {
  corners: Array<[number, number]>;
  element: number;
};

export type WallpaperGroupSpec = {
  id: number;
  name: string;
  order: number;
  base: number;
  mirrors: boolean;
  hex: boolean;
};

export type WallpaperState = {
  spec: WallpaperGroupSpec;
  theta: number;
  twoCos: number;
  mirrored: boolean;
  points: WallpaperPoint[];
  triangles: WallpaperTriangle[];
  latticeA: [number, number];
  latticeB: [number, number];
  rotationMismatch: number;
  mirrorMismatch: number;
  translationMismatch: number;
  orderError: number;
  /** Linear size of the flag inside one cell. The group does not depend on it. */
  motifScale: number;
};

export function groupSpec(group: number): WallpaperGroupSpec {
  const id = Math.max(0, Math.min(2, Math.round(group)));
  if (id === 1) return { id, name: "p6m", order: 6, base: Math.PI / 3, mirrors: true, hex: true };
  if (id === 2) return { id, name: "p3", order: 3, base: (2 * Math.PI) / 3, mirrors: false, hex: true };
  return { id: 0, name: "p4m", order: 4, base: Math.PI / 2, mirrors: true, hex: false };
}

export function wantsMirrors(spec: WallpaperGroupSpec, mirrorMode: number): boolean {
  const mode = Math.round(mirrorMode);
  if (mode === 1) return false;
  if (mode === 2) return true;
  return spec.mirrors;
}

function rotate(x: number, y: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * x - s * y, s * x + c * y];
}

function motif(scale: number): Array<[number, number]> {
  return [
    [0.42 * scale, 0.12 * scale],
    [1.2 * scale, 0.34 * scale],
    [0.58 * scale, 1.05 * scale],
  ];
}

export function simulateWallpaper(params: WallpaperParams, _seed: number): WallpaperState {
  const spec = groupSpec(params.group);
  const theta = spec.base + (params.angleErrorDeg * Math.PI) / 180;
  const mirrored = wantsMirrors(spec, params.mirrorMode);
  const cells = Math.max(1, Math.min(3, Math.round(params.cells)));
  const petal = params.petal;
  const motifScale = 0.1 + 0.62 * petal;
  const corners0 = motif(motifScale);
  const latticeA: [number, number] = [1, 0];
  const latticeB: [number, number] = spec.hex ? [0.5, Math.sin(Math.PI / 3)] : [0, 1];
  const copies = spec.order * (mirrored ? 2 : 1);
  const triangles: WallpaperTriangle[] = [];
  const points: WallpaperPoint[] = [];
  for (let j = -cells; j <= cells; j++) {
    for (let i = -cells; i <= cells; i++) {
      const ox = i * latticeA[0] + j * latticeB[0];
      const oy = i * latticeA[1] + j * latticeB[1];
      for (let element = 0; element < copies; element++) {
        const turn = element % spec.order;
        const flip = mirrored && element >= spec.order;
        const angle = theta * turn;
        const local = corners0.map(([x, y]) => {
          const px = flip ? x : x;
          const py = flip ? -y : y;
          const [rx, ry] = rotate(px, py, angle);
          return [rx + ox, ry + oy] as [number, number];
        });
        triangles.push({ corners: local, element });
        for (const [x, y] of local) points.push({ x, y, i, j, element });
      }
    }
  }
  const cell0 = points.filter((point) => point.i === 0 && point.j === 0);
  const rotationMismatch = mismatch(cell0, (x, y) => rotate(x, y, spec.base));
  const mirrorMismatch = mismatch(cell0, (x, y) => [x, -y]);
  const translationMismatch = mismatch(
    points.filter((point) => point.i < cells && point.i > -cells && point.j < cells && point.j > -cells),
    (x, y) => [x + latticeA[0], y + latticeA[1]],
    points,
  );
  return {
    spec,
    theta,
    twoCos: 2 * Math.cos(theta),
    mirrored,
    points,
    triangles,
    latticeA,
    latticeB,
    rotationMismatch,
    mirrorMismatch,
    translationMismatch,
    orderError: Math.abs(spec.order * theta - 2 * Math.PI),
    motifScale,
  };
}

function mismatch(
  points: WallpaperPoint[],
  map: (x: number, y: number) => [number, number],
  universe: WallpaperPoint[] = points,
): number {
  if (points.length === 0) return Number.POSITIVE_INFINITY;
  const cell = 0.04;
  const buckets = new Map<string, Array<[number, number]>>();
  const key = (ix: number, iy: number) => `${ix},${iy}`;
  for (const point of universe) {
    const ix = Math.floor(point.x / cell);
    const iy = Math.floor(point.y / cell);
    const bucket = buckets.get(key(ix, iy));
    if (bucket) bucket.push([point.x, point.y]);
    else buckets.set(key(ix, iy), [[point.x, point.y]]);
  }
  let worst = 0;
  for (const point of points) {
    const [x, y] = map(point.x, point.y);
    const ix = Math.floor(x / cell);
    const iy = Math.floor(y / cell);
    let best = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = buckets.get(key(ix + dx, iy + dy));
        if (!bucket) continue;
        for (const [qx, qy] of bucket) {
          const distance = Math.hypot(qx - x, qy - y);
          if (distance < best) best = distance;
        }
      }
    }
    if (best > worst) worst = best;
  }
  return worst;
}
