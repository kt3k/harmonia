import type { AnySpecimen } from "./types.js";
import { fourier } from "./fourier/index.js";
import { phyllotaxis } from "./phyllotaxis/index.js";
import { resonance } from "./resonance/index.js";

export const specimens: AnySpecimen[] = [
  phyllotaxis as unknown as AnySpecimen,
  fourier as unknown as AnySpecimen,
  resonance as unknown as AnySpecimen,
];

export function getSpecimen(id: string): AnySpecimen | undefined {
  return specimens.find((specimen) => specimen.id === id);
}

export const plates = {
  phyllotaxis,
  fourier,
  resonance,
};
