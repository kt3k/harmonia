import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { chladniChecks } from "./checks.js";
import { composeChladni } from "./compose.js";
import { chladniMeta } from "./meta.js";
import { chladniMetrics } from "./metrics.js";
import { simulateChladni, type ChladniParams, type ChladniState } from "./simulate.js";

const defaults = defaultsFrom(chladniMeta.params) as ChladniParams;

function timebase(_params: ChladniParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  return { max: Math.PI * 2, speed: 1.6, label: "Cycle" };
}

export const chladniPlate = {
  id: chladniMeta.id,
  meta: chladniMeta,
  defaults,
  seed: 1,
  simulate: simulateChladni,
  compose: composeChladni,
  metrics: chladniMetrics,
  timebase,
};

export const chladni: Specimen<ChladniParams, ChladniState> = {
  ...chladniPlate,
  checks: chladniChecks,
};
