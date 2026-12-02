export type ChladniParams = {
  modeM: number;
  modeN: number;
  /** Weight of the swapped mode (n, m). Equal magnitude is a symmetric superposition. */
  alpha: number;
  /** Weight of a foreign mode (m+1, n+1), which is not in the same eigenspace. */
  contamination: number;
  resolution: number;
};

export type ChladniState = {
  m: number;
  n: number;
  alpha: number;
  contamination: number;
  lambda: number;
  resolution: number;
  /** Row-major samples of u on [0, 1]², (resolution + 1)² values. */
  values: number[];
  symmetryError: number;
  norm: number;
  normExpected: number;
};

export function chladniField(
  x: number,
  y: number,
  m: number,
  n: number,
  alpha: number,
  contamination: number,
): number {
  const pi = Math.PI;
  return (
    Math.sin(m * pi * x) * Math.sin(n * pi * y) +
    alpha * Math.sin(n * pi * x) * Math.sin(m * pi * y) +
    contamination * Math.sin((m + 1) * pi * x) * Math.sin((n + 1) * pi * y)
  );
}

export function eigenvalue(m: number, n: number): number {
  return Math.PI * Math.PI * (m * m + n * n);
}

export function expectedNorm(m: number, n: number, alpha: number): number {
  if (m === n) return ((1 + alpha) * (1 + alpha)) / 4;
  return (1 + alpha * alpha) / 4;
}

export function simulateChladni(params: ChladniParams, _seed: number): ChladniState {
  const m = Math.max(1, Math.round(params.modeM));
  const n = Math.max(1, Math.round(params.modeN));
  const alpha = params.alpha;
  const contamination = params.contamination;
  const resolution = Math.max(24, Math.min(96, Math.round(params.resolution)));
  const values: number[] = [];
  const span = resolution + 1;
  for (let j = 0; j < span; j++) {
    const y = j / resolution;
    for (let i = 0; i < span; i++) {
      const x = i / resolution;
      values.push(chladniField(x, y, m, n, alpha, contamination));
    }
  }
  let symmetryError = 0;
  const sign = alpha < 0 && m !== n ? -1 : 1;
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const here = values[j * span + i] ?? 0;
      const there = values[i * span + j] ?? 0;
      symmetryError = Math.max(symmetryError, Math.abs(here - sign * there));
    }
  }
  let sum = 0;
  for (let j = 0; j < resolution; j++) {
    for (let i = 0; i < resolution; i++) {
      const u = values[j * span + i] ?? 0;
      sum += u * u;
    }
  }
  const h = 1 / resolution;
  const norm = sum * h * h;
  return {
    m,
    n,
    alpha,
    contamination,
    lambda: eigenvalue(m, n),
    resolution,
    values,
    symmetryError,
    norm,
    normExpected: expectedNorm(m, n, alpha),
  };
}
