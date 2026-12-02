import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { keplerChecks } from "./checks.js";
import { composeKepler } from "./compose.js";
import { keplerMeta } from "./meta.js";
import { keplerMetrics } from "./metrics.js";
import { simulateKepler, type KeplerParams, type KeplerState } from "./simulate.js";

const defaults = defaultsFrom(keplerMeta.params) as KeplerParams;

function timebase(params: KeplerParams, stage: Stage): Timebase | null {
  void params;
  if (stage.playback !== "orbit") return null;
  return { max: Math.PI * 2, speed: 1.15, label: "Time" };
}

export const keplerPlate = {
  id: keplerMeta.id,
  meta: keplerMeta,
  defaults,
  seed: 1,
  simulate: simulateKepler,
  compose: composeKepler,
  metrics: keplerMetrics,
  timebase,
};

export const kepler: Specimen<KeplerParams, KeplerState> = {
  ...keplerPlate,
  checks: keplerChecks,
};
