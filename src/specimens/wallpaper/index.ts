import type { Specimen, Stage, Timebase } from "../types.js";
import { defaultsFrom } from "../types.js";
import { wallpaperChecks } from "./checks.js";
import { composeWallpaper } from "./compose.js";
import { wallpaperMeta } from "./meta.js";
import { wallpaperMetrics } from "./metrics.js";
import { simulateWallpaper, type WallpaperParams, type WallpaperState } from "./simulate.js";

const defaults = defaultsFrom(wallpaperMeta.params) as WallpaperParams;

function timebase(_params: WallpaperParams, _stage: Stage): Timebase | null {
  return null;
}

export const wallpaperPlate = {
  id: wallpaperMeta.id,
  meta: wallpaperMeta,
  defaults,
  seed: 1,
  simulate: simulateWallpaper,
  compose: composeWallpaper,
  metrics: wallpaperMetrics,
  timebase,
};

export const wallpaper: Specimen<WallpaperParams, WallpaperState> = {
  ...wallpaperPlate,
  checks: wallpaperChecks,
};
