/** Golden ratio φ = (1 + √5) / 2. */
export const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

/**
 * Golden angle in radians: π(3 − √5) = 2π / φ².
 * Successive florets separated by this angle fill a disk with Fibonacci parastichies.
 */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Same angle in degrees: 180(3 − √5) ≈ 137.507764°. */
export const GOLDEN_ANGLE_DEG = 180 * (3 - Math.sqrt(5));

/** Gibbs constant (2/π) Si(π), the limiting peak of the square-wave partial sums. */
export const GIBBS_CONSTANT = (2 / Math.PI) * sineIntegral(Math.PI);

/**
 * Si(x) = ∫₀ˣ sin(t)/t dt = Σ (-1)^n x^{2n+1} / ((2n+1) · (2n+1)!).
 * The series is summed directly so the Gibbs limit (2/π) Si(π) is stable.
 */
export function sineIntegral(x: number): number {
  if (x === 0) return 0;
  const z = Math.abs(x);
  let power = z;
  let fact = 1;
  let sum = 0;
  for (let n = 0; n < 80; n++) {
    const k = 2 * n + 1;
    if (n > 0) {
      power *= z * z;
      fact *= 2 * n * (2 * n + 1);
    }
    const term = (n % 2 === 0 ? 1 : -1) * (power / (k * fact));
    sum += term;
    if (Math.abs(term) < 1e-16) break;
  }
  return (x < 0 ? -1 : 1) * sum;
}

export function isSquare(n: number): boolean {
  if (n < 0) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

/** n > 0 is a Fibonacci number iff 5n² ± 4 is a perfect square. */
export function isFibonacci(n: number): boolean {
  if (!Number.isInteger(n) || n <= 0) return false;
  return isSquare(5 * n * n + 4) || isSquare(5 * n * n - 4);
}

export function consecutiveFibonacci(a: number, b: number): boolean {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (!isFibonacci(lo) || !isFibonacci(hi) || lo === hi) return false;
  let x = 1;
  let y = 1;
  while (y < hi) {
    const z = x + y;
    x = y;
    y = z;
  }
  return x === lo && y === hi;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatFixed(value: number, digits: number): string {
  if (!Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

export function formatSci(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e-3 && abs < 1e5) return formatFixed(value, Math.min(6, digits + 2));
  return value.toExponential(digits);
}

export function nearlyEqual(a: number, b: number, tol: number): boolean {
  return Math.abs(a - b) <= tol;
}
