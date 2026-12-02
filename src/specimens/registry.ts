import type { AnySpecimen } from "./types.js";
import { analemma } from "./analemma/index.js";
import { chladni } from "./chladni/index.js";
import { epicycloid } from "./epicycloid/index.js";
import { fourier } from "./fourier/index.js";
import { kepler } from "./kepler/index.js";
import { lissajous } from "./lissajous/index.js";
import { logistic } from "./logistic/index.js";
import { pendulum } from "./pendulum/index.js";
import { phyllotaxis } from "./phyllotaxis/index.js";
import { resonance } from "./resonance/index.js";
import { twoslit } from "./twoslit/index.js";
import { wallpaper } from "./wallpaper/index.js";

export const specimens: AnySpecimen[] = [
  phyllotaxis as unknown as AnySpecimen,
  fourier as unknown as AnySpecimen,
  resonance as unknown as AnySpecimen,
  lissajous as unknown as AnySpecimen,
  chladni as unknown as AnySpecimen,
  wallpaper as unknown as AnySpecimen,
  pendulum as unknown as AnySpecimen,
  twoslit as unknown as AnySpecimen,
  logistic as unknown as AnySpecimen,
  epicycloid as unknown as AnySpecimen,
  analemma as unknown as AnySpecimen,
  kepler as unknown as AnySpecimen,
];

export function getSpecimen(id: string): AnySpecimen | undefined {
  return specimens.find((specimen) => specimen.id === id);
}

export const plates = {
  phyllotaxis,
  fourier,
  resonance,
  lissajous,
  chladni,
  wallpaper,
  pendulum,
  twoslit,
  logistic,
  epicycloid,
  analemma,
  kepler,
};
