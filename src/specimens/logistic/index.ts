import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { logisticChecks } from "./checks.js";
import { composeLogistic } from "./compose.js";
import { logisticMeta } from "./meta.js";
import { logisticMetrics } from "./metrics.js";
import { simulateLogistic, type LogisticParams, type LogisticState } from "./simulate.js";

const defaults = defaultsFrom(logisticMeta.params) as LogisticParams;

function timebase(_params: LogisticParams, stage: Stage): Timebase | null {
  if (stage.playback !== "growth") return null;
  return { max: 1, speed: stage.figure?.view === "wide" ? 0.22 : 0.35, label: stage.figure?.view === "wide" ? "Cascade" : "Steps" };
}

export const logisticPlate = {
  id: logisticMeta.id,
  meta: logisticMeta,
  defaults,
  seed: 1,
  simulate: simulateLogistic,
  compose: composeLogistic,
  metrics: logisticMetrics,
  timebase,
};

export const logistic: Specimen<LogisticParams, LogisticState> = {
  ...logisticPlate,
  checks: logisticChecks,
};
