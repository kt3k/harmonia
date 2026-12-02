import { formatFixed } from "../../core/numbers.js";
import type { MetricReading } from "../types.js";
import type { AnalemmaParams, AnalemmaState } from "./simulate.js";

export function analemmaMetrics(state: AnalemmaState, params: AnalemmaParams): MetricReading[] {
  let ecc = 0;
  let obl = 0;
  for (const day of state.days) {
    ecc = Math.max(ecc, Math.abs(day.eccPart));
    obl = Math.max(obl, Math.abs(day.oblPart));
  }
  return [
    { id: "declination", label: "Solstice δ", display: `${formatFixed(state.maxDeclination, 2)}°`, value: state.maxDeclination },
    {
      id: "declinationLaw",
      label: "Declination law",
      display: Math.round(params.declinationMode) === 1 ? "ε sin λ" : "arcsin",
      value: Math.round(params.declinationMode) === 1 ? 1 : 0,
    },
    { id: "obliquity", label: "Obliquity ε", display: `${formatFixed(params.obliquityDeg, 2)}°`, value: params.obliquityDeg },
    { id: "eotMin", label: "EOT minimum", display: `${formatFixed(state.minEot, 2)} min`, value: state.minEot },
    { id: "eotMax", label: "EOT maximum", display: `${formatFixed(state.maxEot, 2)} min`, value: state.maxEot },
    { id: "ecc", label: "Eccentricity part", display: `${formatFixed(ecc, 2)} min`, value: ecc },
    { id: "tilt", label: "Obliquity part", display: `${formatFixed(obl, 2)} min`, value: obl },
  ];
}
