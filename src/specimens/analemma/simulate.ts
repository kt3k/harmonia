import { eccentricAnomaly } from "../../core/integrate.js";

export type AnalemmaParams = {
  obliquityDeg: number;
  eccentricity: number;
  /** Longitude of perihelion, degrees from the March equinox. */
  perihelionDeg: number;
  /** Day of perihelion, counting from 0 on 1 January. */
  perihelionDay: number;
  /** 0 solves Kepler's equation. 1 sets the true anomaly equal to the mean anomaly. */
  orbitModel: number;
  /** 0 uses δ = arcsin(sin ε sin λ). 1 uses the small-angle stand-in δ = ε sin λ. */
  declinationMode: number;
};

export type AnalemmaDay = {
  day: number;
  meanAnomaly: number;
  eccentricAnomaly: number;
  trueAnomaly: number;
  lambda: number;
  alpha: number;
  declination: number;
  eot: number;
  eccPart: number;
  oblPart: number;
};

export type AnalemmaState = {
  days: AnalemmaDay[];
  year: number;
  maxDeclination: number;
  minDeclination: number;
  minEot: number;
  maxEot: number;
  declinationError: number;
  componentError: number;
  keplerError: number;
  seriesError: number;
};

export const TROPICAL_YEAR = 365.2422;
const SAMPLES = 720;
const MINUTES_PER_RADIAN = 1440 / (2 * Math.PI);

export function wrapPi(angle: number): number {
  const tau = Math.PI * 2;
  let x = (angle + Math.PI) % tau;
  if (x < 0) x += tau;
  return x - Math.PI;
}

export function trueAnomaly(eccentric: number, eccentricity: number): number {
  const raw = Math.atan2(
    Math.sqrt(Math.max(0, 1 - eccentricity * eccentricity)) * Math.sin(eccentric),
    Math.cos(eccentric) - eccentricity,
  );
  const turns = Math.round((eccentric - raw) / (2 * Math.PI));
  return raw + turns * 2 * Math.PI;
}

export function rightAscension(lambda: number, obliquity: number): number {
  const tau = Math.PI * 2;
  const turns = Math.floor(lambda / tau);
  const reduced = lambda - turns * tau;
  const alpha = Math.atan2(Math.sin(reduced) * Math.cos(obliquity), Math.cos(reduced));
  const principal = alpha < 0 ? alpha + tau : alpha;
  return principal + turns * tau;
}

export function exactDeclination(lambda: number, obliquity: number): number {
  return Math.asin(Math.sin(obliquity) * Math.sin(lambda));
}

export function simulateAnalemma(params: AnalemmaParams, _seed: number): AnalemmaState {
  const obliquity = (params.obliquityDeg * Math.PI) / 180;
  const eccentricity = Math.min(0.8, Math.max(0, params.eccentricity));
  const varpi = (params.perihelionDeg * Math.PI) / 180;
  const perihelionDay = params.perihelionDay;
  const kepler = Math.round(params.orbitModel) !== 1;
  const exactDelta = Math.round(params.declinationMode) !== 1;
  const days: AnalemmaDay[] = [];
  let maxDeclination = -Infinity;
  let minDeclination = Infinity;
  let minEot = Infinity;
  let maxEot = -Infinity;
  let declinationError = 0;
  let componentError = 0;
  let keplerError = 0;
  let seriesError = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const day = (i / SAMPLES) * TROPICAL_YEAR;
    const meanAnomaly = (2 * Math.PI * (day - perihelionDay)) / TROPICAL_YEAR;
    const solvedE = eccentricAnomaly(meanAnomaly, eccentricity);
    const solvedNu = trueAnomaly(solvedE, eccentricity);
    const eccentric = kepler ? solvedE : meanAnomaly;
    const nu = kepler ? solvedNu : meanAnomaly;
    const lambda = nu + varpi;
    const meanLongitude = meanAnomaly + varpi;
    const alpha = rightAscension(lambda, obliquity);
    const exact = exactDeclination(lambda, obliquity);
    const declination = exactDelta ? exact : obliquity * Math.sin(lambda);
    const eot = wrapPi(meanLongitude - alpha);
    const eccPart = wrapPi(meanLongitude - lambda);
    const oblPart = wrapPi(lambda - alpha);
    const eotMinutes = eot * MINUTES_PER_RADIAN;
    const declinationDeg = (declination * 180) / Math.PI;
    maxDeclination = Math.max(maxDeclination, declinationDeg);
    minDeclination = Math.min(minDeclination, declinationDeg);
    minEot = Math.min(minEot, eotMinutes);
    maxEot = Math.max(maxEot, eotMinutes);
    declinationError = Math.max(declinationError, Math.abs(declination - exact));
    componentError = Math.max(componentError, Math.abs(wrapPi(eot - wrapPi(eccPart + oblPart))));
    keplerError = Math.max(keplerError, Math.abs(eccentric - eccentricity * Math.sin(eccentric) - meanAnomaly));
    const series = 2 * eccentricity * Math.sin(meanAnomaly) + 1.25 * eccentricity * eccentricity * Math.sin(2 * meanAnomaly);
    seriesError = Math.max(seriesError, Math.abs(solvedNu - meanAnomaly - series));
    days.push({
      day,
      meanAnomaly,
      eccentricAnomaly: eccentric,
      trueAnomaly: nu,
      lambda,
      alpha,
      declination: declinationDeg,
      eot: eotMinutes,
      eccPart: eccPart * MINUTES_PER_RADIAN,
      oblPart: oblPart * MINUTES_PER_RADIAN,
    });
  }
  return {
    days,
    year: TROPICAL_YEAR,
    maxDeclination,
    minDeclination,
    minEot,
    maxEot,
    declinationError,
    componentError,
    keplerError,
    seriesError,
  };
}
