import { keplerPeriod } from "../../core/integrate.js";
import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { resonanceChecks } from "./checks.js";
import { composeResonance } from "./compose.js";
import { resonanceMeta } from "./meta.js";
import { resonanceMetrics } from "./metrics.js";
import { simulateResonance, type ResonanceParams, type ResonanceState } from "./simulate.js";

const defaults = defaultsFrom(resonanceMeta.params) as ResonanceParams;

function timebase(params: ResonanceParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  if (stage.figure?.view === "pair") {
    const n1 = 1;
    const max = (3 * 2 * Math.PI) / n1;
    return { max, speed: max / 18, label: "t" };
  }
  const period = keplerPeriod(1, 1);
  const laps = Math.max(1, Math.round(params.periods));
  return { max: period * laps, speed: period / 7, label: "t" };
}

export const resonancePlate = {
  id: resonanceMeta.id,
  meta: resonanceMeta,
  defaults,
  seed: 1,
  simulate: simulateResonance,
  compose: composeResonance,
  metrics: resonanceMetrics,
  timebase,
};

export const resonance: Specimen<ResonanceParams, ResonanceState> = {
  ...resonancePlate,
  checks: resonanceChecks,
};
