import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { analemmaChecks } from "./checks.js";
import { composeAnalemma } from "./compose.js";
import { analemmaMeta } from "./meta.js";
import { analemmaMetrics } from "./metrics.js";
import { simulateAnalemma, type AnalemmaParams, type AnalemmaState } from "./simulate.js";

const defaults = defaultsFrom(analemmaMeta.params) as AnalemmaParams;

function timebase(_params: AnalemmaParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  return { max: 1, speed: 0.08, label: "Year" };
}

export const analemmaPlate = {
  id: analemmaMeta.id,
  meta: analemmaMeta,
  defaults,
  seed: 1,
  simulate: simulateAnalemma,
  compose: composeAnalemma,
  metrics: analemmaMetrics,
  timebase,
};

export const analemma: Specimen<AnalemmaParams, AnalemmaState> = {
  ...analemmaPlate,
  checks: analemmaChecks,
};
