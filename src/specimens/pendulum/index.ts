import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { pendulumChecks } from "./checks.js";
import { composePendulum } from "./compose.js";
import { pendulumMeta } from "./meta.js";
import { pendulumMetrics } from "./metrics.js";
import { simulatePendulum, type PendulumParams, type PendulumState } from "./simulate.js";

const defaults = defaultsFrom(pendulumMeta.params) as PendulumParams;

function timebase(params: PendulumParams, stage: Stage): Timebase | null {
  void params;
  if (stage.playback !== "orbit") return null;
  return { max: 22, speed: 1.8, label: "Time" };
}

export const pendulumPlate = {
  id: pendulumMeta.id,
  meta: pendulumMeta,
  defaults,
  seed: 1,
  simulate: simulatePendulum,
  compose: composePendulum,
  metrics: pendulumMetrics,
  timebase,
};

export const pendulum: Specimen<PendulumParams, PendulumState> = {
  ...pendulumPlate,
  checks: pendulumChecks,
};
