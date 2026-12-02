import type { Specimen, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { phyllotaxisChecks } from "./checks.js";
import { composePhyllotaxis } from "./compose.js";
import { phyllotaxisMeta } from "./meta.js";
import { phyllotaxisMetrics } from "./metrics.js";
import { simulatePhyllotaxis, type PhyllotaxisParams, type PhyllotaxisState } from "./simulate.js";

const defaults = defaultsFrom(phyllotaxisMeta.params) as PhyllotaxisParams;

export const phyllotaxisPlate = {
  id: phyllotaxisMeta.id,
  meta: phyllotaxisMeta,
  defaults,
  seed: 1,
  simulate: simulatePhyllotaxis,
  compose: composePhyllotaxis,
  metrics: phyllotaxisMetrics,
  timebase(params: PhyllotaxisParams, stage: { playback?: string }): Timebase | null {
    if (stage.playback !== "growth") return null;
    return { max: 1, speed: 0.16, label: "Growth" };
  },
};

export const phyllotaxis: Specimen<PhyllotaxisParams, PhyllotaxisState> = {
  ...phyllotaxisPlate,
  checks: phyllotaxisChecks,
};
