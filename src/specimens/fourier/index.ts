import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { fourierChecks } from "./checks.js";
import { composeFourier } from "./compose.js";
import { fourierMeta } from "./meta.js";
import { fourierMetrics } from "./metrics.js";
import { simulateFourier, type FourierParams, type FourierState } from "./simulate.js";

const defaults = defaultsFrom(fourierMeta.params) as FourierParams;

function timebase(params: FourierParams, stage: Stage): Timebase | null {
  if (stage.playback !== "terms") return null;
  const max = Math.max(1, Math.round(params.terms));
  return { max, speed: Math.max(4, max / 6), label: "Terms" };
}

export const fourierPlate = {
  id: fourierMeta.id,
  meta: fourierMeta,
  defaults,
  seed: 1,
  simulate(params: FourierParams, seed: number): FourierState {
    return simulateFourier(params, seed);
  },
  compose: composeFourier,
  metrics: fourierMetrics,
  timebase,
};

export const fourier: Specimen<FourierParams, FourierState> = {
  ...fourierPlate,
  checks: fourierChecks,
};
