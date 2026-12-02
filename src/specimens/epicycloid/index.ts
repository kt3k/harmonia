import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { epicycloidChecks } from "./checks.js";
import { composeEpicycloid } from "./compose.js";
import { epicycloidMeta } from "./meta.js";
import { epicycloidMetrics } from "./metrics.js";
import { closureTurns, simulateEpicycloid, type EpicycloidParams, type EpicycloidState } from "./simulate.js";

const defaults = defaultsFrom(epicycloidMeta.params) as EpicycloidParams;

function timebase(params: EpicycloidParams, stage: Stage): Timebase | null {
  if (stage.playback !== "orbit") return null;
  const turns = closureTurns(params.fixedRadius, params.rollingRadius);
  const span = 2 * Math.PI * (turns > 0 ? turns : 1);
  return { max: span, speed: 1.15, label: "Roll" };
}

export const epicycloidPlate = {
  id: epicycloidMeta.id,
  meta: epicycloidMeta,
  defaults,
  seed: 1,
  simulate: simulateEpicycloid,
  compose: composeEpicycloid,
  metrics: epicycloidMetrics,
  timebase,
};

export const epicycloid: Specimen<EpicycloidParams, EpicycloidState> = {
  ...epicycloidPlate,
  checks: epicycloidChecks,
};
