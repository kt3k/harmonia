import { ink } from "./palette.js";
import { fitWorld, type Bounds, type SceneLabel } from "./scene.js";

/**
 * Figure labels are measured at these sizes. They match QUALITY.figurePad,
 * QUALITY.labelMinPx, and frameSize in the quality audit.
 */
const PAD = 26;
const SIZE = 13;
const INSET = 10;

export function plateFrame(specimenId: string, view?: string): { width: number; height: number } {
  const width = 720;
  if (view === "pair") return { width, height: Math.round((width * 9.2) / 16) };
  if (view === "wide" || specimenId === "fourier") return { width, height: Math.round((width * 10.5) / 16) };
  return { width, height: width };
}

/** An ink label parked in a corner of the sheet, inside the measured margin. */
export function cornerLabel(
  bounds: Bounds,
  frame: { width: number; height: number },
  text: string,
  place: "sw" | "se" | "nw" | "ne",
): SceneLabel {
  const fit = fitWorld(bounds, frame.width, frame.height, PAD);
  const south = place === "sw" || place === "se";
  const start = place === "sw" || place === "nw";
  const px = start ? PAD + INSET : frame.width - PAD - INSET;
  const py = south ? frame.height - PAD - INSET - 0.2 * SIZE : PAD + INSET + 0.8 * SIZE;
  return {
    text,
    x: bounds.xMin + (px - fit.ox) / fit.scale,
    y: bounds.yMax - (py - fit.oy) / fit.scale,
    size: SIZE,
    fill: ink,
    anchor: start ? "start" : "end",
  };
}
