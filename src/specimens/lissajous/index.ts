import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { lissajousChecks } from "./checks.js";
import { composeLissajous } from "./compose.js";
import { lissajousMeta } from "./meta.js";
import { lissajousMetrics } from "./metrics.js";
import { simulateLissajous, type LissajousParams, type LissajousState } from "./simulate.js";

const defaults = defaultsFrom(lissajousMeta.params) as LissajousParams;

function timebase(_params: LissajousParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  return { max: Math.PI * 2, speed: 1.35, label: "Trace" };
}

export const lissajousPlate = {
  id: lissajousMeta.id,
  meta: lissajousMeta,
  defaults,
  seed: 1,
  simulate: simulateLissajous,
  compose: composeLissajous,
  metrics: lissajousMetrics,
  timebase,
};

export const lissajous: Specimen<LissajousParams, LissajousState> = {
  ...lissajousPlate,
  checks: lissajousChecks,
};
