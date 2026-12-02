import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { twoSlitChecks } from "./checks.js";
import { composeTwoSlit } from "./compose.js";
import { twoSlitMeta } from "./meta.js";
import { twoSlitMetrics } from "./metrics.js";
import { simulateTwoSlit, type TwoSlitParams, type TwoSlitState } from "./simulate.js";

const defaults = defaultsFrom(twoSlitMeta.params) as TwoSlitParams;

function timebase(_params: TwoSlitParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  return { max: 1, speed: 0.18, label: "Screen" };
}

export const twoslitPlate = {
  id: twoSlitMeta.id,
  meta: twoSlitMeta,
  defaults,
  seed: 1,
  simulate: simulateTwoSlit,
  compose: composeTwoSlit,
  metrics: twoSlitMetrics,
  timebase,
};

export const twoslit: Specimen<TwoSlitParams, TwoSlitState> = {
  ...twoslitPlate,
  checks: twoSlitChecks,
};
