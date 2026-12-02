import type { PlateFigure } from "../core/scene.js";

export type CheckKind = "conservation" | "symmetry" | "accuracy" | "divergence" | "identity";

/** An intentional exception to one quality warning. The rationale is required. */
export type QualityWaiver = {
  id: string;
  /** When set, only the warning with this scope is waived. */
  scope?: string;
  rationale: string;
};

export type ParamSpec = {
  id: string;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  default: number;
  digits?: number;
  unit?: string;
  /** Hidden behind the numerical disclosure. Still part of the recipe. */
  advanced?: boolean;
  choices?: Array<{ value: number; label: string }>;
};

export type Stage = {
  id: string;
  kicker: string;
  title: string;
  prompt: string;
  prose: string;
  hint?: string;
  law?: { title: string; expression: string; note?: string };
  /** Parameter values applied when the reader enters this stage. */
  pin: Record<string, number>;
  /** Parameter ids shown as instruments. Order is the display order. */
  controls: string[];
  /** Preset ids offered on this stage. */
  presets: string[];
  /** Metric ids underlined on this stage. */
  watch: string[];
  caption: string;
  /**
   * growth: reveal points in index order.
   * orbit: scrub physical time along the recorded trajectory.
   * terms: rebuild the partial sum up to a moving truncation.
   */
  playback?: "growth" | "orbit" | "terms";
  /** Drawing hints for this stage. The simulation does not read these. */
  figure?: {
    guides?: boolean;
    gibbs?: boolean;
    /** orbit: one body. pair: inertial view beside the relative curve. wide: a short wide plate. */
    view?: "orbit" | "pair" | "wide";
  };
};

export type Preset = {
  id: string;
  label: string;
  blurb: string;
  params: Record<string, number>;
};

export type SpecimenMeta = {
  id: string;
  plate: string;
  title: string;
  latin: string;
  summary: string;
  citation: string;
  params: ParamSpec[];
  stages: Stage[];
  presets: Preset[];
  /** Stage index used for the atlas thumbnail. */
  previewStage: number;
};

export type MetricReading = {
  id: string;
  label: string;
  display: string;
  value: number;
};

export type CheckOutcome =
  | { ok: true; detail: string }
  | { ok: false; detail: string; fix: string };

export type CheckDef<P extends Record<string, number>, S> = {
  id: string;
  kind: CheckKind;
  title: string;
  law: string;
  run: (ctx: CheckContext<P, S>) => CheckOutcome;
};

export type CheckContext<P extends Record<string, number>, S> = {
  params: P;
  seed: number;
  state: S;
  simulate: (params: P, seed: number) => S;
};

export type Timebase = {
  max: number;
  speed: number;
  label: string;
};

export type Specimen<P extends Record<string, number>, S> = {
  id: string;
  meta: SpecimenMeta;
  defaults: P;
  seed: number;
  simulate: (params: P, seed: number) => S;
  compose: (state: S, params: P, stage: Stage, time: number) => PlateFigure;
  metrics: (state: S, params: P) => MetricReading[];
  checks: Array<CheckDef<P, S>>;
  timebase: (params: P, stage: Stage) => Timebase | null;
  /** Quality warnings kept on purpose. Each entry needs a rationale. */
  qualityWaivers?: QualityWaiver[];
};

export type AnySpecimen = Specimen<Record<string, number>, unknown>;

export function defaultsFrom(specs: ParamSpec[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const spec of specs) out[spec.id] = spec.default;
  return out;
}

export function mergeParams<P extends Record<string, number>>(defaults: P, override?: Partial<P>): P {
  const next = { ...defaults };
  if (!override) return next;
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    if (!Number.isFinite(value)) {
      throw new Error(`parameter ${key} is not a finite number`);
    }
    if (!(key in defaults)) {
      throw new Error(`unknown parameter ${key}`);
    }
    (next as Record<string, number>)[key] = value;
  }
  return next;
}
