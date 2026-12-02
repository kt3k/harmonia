import { fail, pass } from "../../core/outcome.js";
import { formatFixed, formatSci } from "../../core/numbers.js";
import type { CheckDef } from "../types.js";
import { rightAscension, wrapPi, type AnalemmaParams, type AnalemmaState } from "./simulate.js";

export const analemmaChecks: Array<CheckDef<AnalemmaParams, AnalemmaState>> = [
  {
    id: "determinism",
    kind: "identity",
    title: "The same seed repeats the year",
    law: "simulate(params, seed) is a pure function",
    run: ({ params, seed, state, simulate }) => {
      const again = simulate(params, seed);
      const same = state.days.length === again.days.length && state.maxDeclination === again.maxDeclination && state.minEot === again.minEot && state.maxEot === again.maxEot;
      return same
        ? pass(`seed=${seed} reproduces ${state.days.length} days`)
        : fail(
            "The same parameters and seed do not reproduce the analemma.",
            "Fix: Declination and the equation of time are determined by obliquity, eccentricity, and the longitude of perihelion. Do not draw them from a clock or a random source.",
          );
    },
  },
  {
    id: "solstice-bound",
    kind: "accuracy",
    title: "The solstices reach the obliquity, and do not pass it",
    law: "|δ| ≤ ε, with equality at the solstices",
    run: ({ params, state }) => {
      const eps = params.obliquityDeg;
      const over = Math.max(state.maxDeclination - eps, -eps - state.minDeclination, 0);
      const short = Math.max(eps - state.maxDeclination, state.minDeclination + eps, 0);
      if (over < 0.02 && short < 0.05) {
        return pass(`declination runs from ${formatFixed(state.minDeclination, 3)}° to ${formatFixed(state.maxDeclination, 3)}°`);
      }
      return fail(
        `Declination runs from ${formatFixed(state.minDeclination, 3)}° to ${formatFixed(state.maxDeclination, 3)}°, not ±${formatFixed(eps, 3)}°.`,
        `Fix: Set declinationMode to 0 and obliquityDeg to ${formatFixed(eps, 3)} only if that is the tilt you claim. δ = arcsin(sin ε sin λ) attains ±ε and never exceeds it. declinationMode is ${params.declinationMode}.`,
      );
    },
  },
  {
    id: "declination-law",
    kind: "identity",
    title: "Declination is the spherical-astronomy formula",
    law: "δ = arcsin(sin ε sin λ)",
    run: ({ params, state }) => {
      return state.declinationError < 1e-8
        ? pass(`max |δ − arcsin(sin ε sin λ)| = ${formatSci(state.declinationError, 2)} rad`)
        : fail(
            `Declination leaves arcsin(sin ε sin λ) by ${formatSci(state.declinationError, 3)} rad.`,
            `Fix: Set declinationMode to 0. The solar declination is δ = arcsin(sin ε sin λ), with ε = obliquityDeg. The stand-in δ = ε sin λ is the small-angle sketch, and declinationMode is ${params.declinationMode}.`,
          );
    },
  },
  {
    id: "kepler-equation",
    kind: "identity",
    title: "The true anomaly comes from Kepler's equation",
    law: "M = E − e sin E",
    run: ({ params, state }) => {
      if (Math.round(params.orbitModel) === 1 && params.eccentricity > 1e-4) {
        return fail(
          `Kepler's equation is missed by ${formatSci(state.keplerError, 3)} rad.`,
          `Fix: Set orbitModel to 0. The mean anomaly and the eccentric anomaly are tied by M = E − e sin E. Setting the true anomaly equal to the mean anomaly (orbitModel = 1) drops the eccentricity part of the equation of time. eccentricity is ${params.eccentricity}.`,
        );
      }
      return state.keplerError < 1e-8
        ? pass(`Kepler residual ${formatSci(state.keplerError, 2)}`)
        : fail(
            `Kepler's equation is missed by ${formatSci(state.keplerError, 3)}.`,
            "Fix: Set orbitModel to 0. Solve M = E − e sin E for the eccentric anomaly, then convert to the true anomaly. eccentricity and perihelionDeg set the size of that correction.",
          );
    },
  },
  {
    id: "equation-of-time",
    kind: "conservation",
    title: "The equation of time is the sum of its two causes",
    law: "E = (L − λ) + (λ − α)",
    run: ({ params, state }) => {
      let worst = 0;
      const varpi = (params.perihelionDeg * Math.PI) / 180;
      const eps = (params.obliquityDeg * Math.PI) / 180;
      for (const day of state.days) {
        const meanLongitude = day.meanAnomaly + varpi;
        const eot = wrapPi(meanLongitude - day.alpha);
        const ecc = wrapPi(meanLongitude - day.lambda);
        const obl = wrapPi(day.lambda - day.alpha);
        worst = Math.max(worst, Math.abs(wrapPi(eot - wrapPi(ecc + obl))));
        const alpha = rightAscension(day.lambda, eps);
        const identity = Math.sin(alpha) * Math.cos(day.lambda) - Math.cos(alpha) * Math.cos(eps) * Math.sin(day.lambda);
        worst = Math.max(worst, Math.abs(identity));
      }
      return worst < 1e-8
        ? pass(`component residual ${formatSci(worst, 2)}`)
        : fail(
            `The equation of time does not split into eccentricity plus obliquity (residual ${formatSci(worst, 3)}).`,
            "Fix: E = wrap(L − α) equals wrap( (L − λ) + (λ − α) ). The first term is the equation of center, from eccentricity. The second is the tilt, through tan α = cos ε tan λ. Set orbitModel to 0 and declinationMode to 0.",
          );
    },
  },
  {
    id: "equation-of-center",
    kind: "accuracy",
    title: "The eccentricity series matches Earth's orbit",
    law: "ν − M = 2e sin M + (5/4) e² sin 2M + O(e³)",
    run: ({ params, state }) => {
      return state.seriesError < 5e-4
        ? pass(`series residual ${formatSci(state.seriesError, 2)}`)
        : fail(
            `The equation of center leaves the second-order series by ${formatSci(state.seriesError, 3)} rad.`,
            `Fix: Set eccentricity to 0.0167086. ν − M = 2e sin M + (5/4) e² sin 2M is the eccentricity part of the equation of time through second order. At eccentricity = ${params.eccentricity} the remainder is no longer a small correction.`,
          );
    },
  },
  {
    id: "earth-analemma",
    kind: "accuracy",
    title: "Earth's equation of time runs from about −14 minutes to about +16",
    law: "min E ≈ −14 min,   max E ≈ +16 min",
    run: ({ params, state }) => {
      const lowOk = state.minEot < -12.8 && state.minEot > -16.2;
      const highOk = state.maxEot > 14.2 && state.maxEot < 17.6;
      if (lowOk && highOk) {
        return pass(`equation of time from ${formatFixed(state.minEot, 2)} to ${formatFixed(state.maxEot, 2)} min`);
      }
      return fail(
        `The equation of time runs from ${formatFixed(state.minEot, 2)} to ${formatFixed(state.maxEot, 2)} minutes.`,
        `Fix: Set obliquityDeg to 23.43929, eccentricity to 0.0167086, perihelionDeg to 282.94, and perihelionDay to 3.5, with orbitModel = 0. Those are the Earth's tilt and orbit, and the equation of time then runs from about −14 minutes to about +16. obliquityDeg is ${params.obliquityDeg}, eccentricity is ${params.eccentricity}.`,
      );
    },
  },
  {
    id: "finite",
    kind: "divergence",
    title: "The year stays finite",
    law: "declination and the equation of time are finite",
    run: ({ state }) => {
      const bad = state.days.some((day) => !Number.isFinite(day.declination) || !Number.isFinite(day.eot) || !Number.isFinite(day.lambda));
      return bad
        ? fail(
            "A day of the year is not finite.",
            "Fix: Keep obliquityDeg below 90 and eccentricity below 1. δ = arcsin(sin ε sin λ) is then finite, and so is the equation of time.",
          )
        : pass(`${state.days.length} days are finite`);
    },
  },
];
