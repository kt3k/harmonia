import assert from "node:assert/strict";
import { test } from "node:test";
import { runChecks, type SpecimenReport } from "../src/core/check.js";
import { analemma } from "../src/specimens/analemma/index.js";
import { chladni } from "../src/specimens/chladni/index.js";
import { epicycloid } from "../src/specimens/epicycloid/index.js";
import { kepler } from "../src/specimens/kepler/index.js";
import { lissajous } from "../src/specimens/lissajous/index.js";
import { logistic } from "../src/specimens/logistic/index.js";
import { pendulum } from "../src/specimens/pendulum/index.js";
import { twoslit } from "../src/specimens/twoslit/index.js";
import { wallpaper } from "../src/specimens/wallpaper/index.js";

function failedIds(report: SpecimenReport): string[] {
  return report.checks.filter((check) => !check.ok).map((check) => check.id);
}

function assertFixes(report: SpecimenReport, pattern: RegExp): void {
  assert.equal(report.ok, false);
  assert.ok(report.fixes.length > 0);
  for (const fix of report.fixes) assert.match(fix, /^Fix:/);
  assert.ok(report.fixes.some((fix) => pattern.test(fix)), report.fixes.join("\n"));
}

test("Lissajous 3:2 at a right angle passes", () => {
  const report = runChecks(lissajous);
  assert.equal(report.ok, true, report.fixes.join("\n"));
  assert.ok(report.checks.length >= 6);
});

test("the golden ratio keeps a Lissajous figure from closing", () => {
  const report = runChecks(lissajous, { params: { irrational: 1 } });
  for (const id of ["closure", "phase-symmetry", "frequency-ratio"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /irrational/);
  assert.match(report.fixes.join("\n"), /golden ratio|freqX/);
});

test("a phase off the right angle breaks the Lissajous mirror", () => {
  const report = runChecks(lissajous, { params: { phaseDeg: 45 } });
  assert.deepEqual(failedIds(report), ["phase-symmetry"]);
  assertFixes(report, /phaseDeg/);
  assert.match(report.fixes[0] ?? "", /π\/2|90/);
});

test("damping drains the Lissajous oscillator energy", () => {
  const report = runChecks(lissajous, { params: { damping: 0.2 } });
  assert.ok(failedIds(report).includes("oscillator-energy"));
  assertFixes(report, /damping/);
});

test("the symmetric Chladni pair passes", () => {
  const report = runChecks(chladni);
  assert.equal(report.ok, true, report.fixes.join("\n"));
});

test("unequal Chladni weights lose the diagonal mirror", () => {
  const report = runChecks(chladni, { params: { alpha: 0.35 } });
  assert.ok(failedIds(report).includes("nodal-symmetry"));
  const helmholtz = report.checks.find((check) => check.id === "helmholtz");
  assert.equal(helmholtz?.ok, true);
  assertFixes(report, /alpha/);
});

test("a foreign Chladni tone leaves the eigenspace", () => {
  const report = runChecks(chladni, { params: { contamination: 0.4 } });
  for (const id of ["helmholtz", "mode-norm", "nodal-symmetry"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /contamination/);
  assert.match(report.fixes.join("\n"), /π²|eigenvalue|m²/);
});

test("p4m, p6m, and p3 each pass at their own angle", () => {
  assert.equal(runChecks(wallpaper).ok, true);
  assert.equal(runChecks(wallpaper, { params: { group: 1 } }).ok, true);
  assert.equal(runChecks(wallpaper, { params: { group: 2 } }).ok, true);
});

test("an angle off 90° breaks the crystallographic restriction", () => {
  const report = runChecks(wallpaper, { params: { angleErrorDeg: 8 } });
  for (const id of ["crystallographic-restriction", "rotation"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /angleErrorDeg/);
  assert.match(report.fixes.join("\n"), /2 cos/);
});

test("dropping the mirrors takes p4m out of the dihedral group", () => {
  const report = runChecks(wallpaper, { params: { mirrorMode: 1 } });
  assert.deepEqual(failedIds(report), ["reflection"]);
  assertFixes(report, /mirrorMode/);
});

test("forcing a mirror onto p3 destroys the chirality", () => {
  const report = runChecks(wallpaper, { params: { group: 2, mirrorMode: 2 } });
  assert.deepEqual(failedIds(report), ["reflection"]);
  assertFixes(report, /mirrorMode/);
  assert.match(report.fixes[0] ?? "", /p3|120/);
});

test("the pendulum released from 70° passes", () => {
  const report = runChecks(pendulum);
  assert.equal(report.ok, true, report.fixes.join("\n"));
});

test("the small-angle torque does not conserve the pendulum energy", () => {
  const report = runChecks(pendulum, { params: { forceLaw: 1 } });
  for (const id of ["energy-conservation", "elliptic-period"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /forceLaw/);
  assert.match(report.fixes.join("\n"), /sin θ|−sin|4 K/);
});

test("explicit Euler drains the pendulum energy", () => {
  const report = runChecks(pendulum, { params: { integrator: 1 } });
  assert.ok(failedIds(report).includes("energy-conservation"));
  assertFixes(report, /integrator/);
});

test("Young's slits in phase pass", () => {
  const report = runChecks(twoslit);
  assert.equal(report.ok, true, report.fixes.join("\n"));
});

test("a slit phase slides the fringes off the axis", () => {
  const report = runChecks(twoslit, { params: { slitPhaseDeg: 40 } });
  for (const id of ["central-maximum", "screen-symmetry", "dark-fringe"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  const spacing = report.checks.find((check) => check.id === "fringe-spacing");
  assert.equal(spacing?.ok, true);
  assertFixes(report, /slitPhaseDeg/);
});

test("dropping the single-slit envelope leaves the missing orders bright", () => {
  const report = runChecks(twoslit, { params: { envelope: 0 } });
  for (const id of ["envelope-zero", "bright-fringe"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /envelope/);
  assert.match(report.fixes.join("\n"), /sinc/);
});

test("a path coefficient other than 1 misplaces the fringes", () => {
  const report = runChecks(twoslit, { params: { pathFactor: 1.7 } });
  assert.ok(failedIds(report).includes("fringe-spacing"));
  assertFixes(report, /pathFactor/);
  assert.match(report.fixes.join("\n"), /λL\/d|1\/d|d sin/);
});

test("the logistic period-2 orbit at r = 3.2 passes", () => {
  const report = runChecks(logistic);
  assert.equal(report.ok, true, report.fixes.join("\n"));
});

test("below r = 3 the logistic fixed point still attracts", () => {
  const report = runChecks(logistic, { params: { r: 2.6 } });
  for (const id of ["fixed-point-unstable", "period-two"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /r\b/);
  assert.match(report.fixes.join("\n"), /1 − 1\/r|2 − r|period 2/);
});

test("past 1 + √6 the logistic period-2 orbit is no longer the attractor", () => {
  const report = runChecks(logistic, { params: { r: 3.8 } });
  assert.ok(failedIds(report).includes("period-two"));
  const bounded = report.checks.find((check) => check.id === "bounded-orbit");
  assert.equal(bounded?.ok, true);
  assertFixes(report, /1 \+ √6|r = 3\.2|r to 3\.2/);
});

test("the logistic map leaves the unit interval once r exceeds 4", () => {
  const report = runChecks(logistic, { params: { r: 4.2 } });
  assert.ok(failedIds(report).includes("bounded-orbit"));
  assertFixes(report, /r\/4|r > 4/);
});

test("the nephroid passes, and so does the astroid", () => {
  assert.equal(runChecks(epicycloid).ok, true);
  const astroid = runChecks(epicycloid, { params: { kind: 1, fixedRadius: 4, rollingRadius: 1, penRatio: 1, slip: 0 } });
  assert.equal(astroid.ok, true, astroid.fixes.join("\n"));
});

test("a pen off the rim is not an epicycloid of cusps", () => {
  const report = runChecks(epicycloid, { params: { penRatio: 1.4 } });
  for (const id of ["arc-length", "cusps"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  const closure = report.checks.find((check) => check.id === "closure");
  assert.equal(closure?.ok, true);
  assertFixes(report, /penRatio/);
  assert.match(report.fixes.join("\n"), /8\(a/);
});

test("slip keeps a rational roulette from closing", () => {
  const report = runChecks(epicycloid, { params: { slip: 0.08 } });
  assert.ok(failedIds(report).includes("closure"));
  assertFixes(report, /slip/);
});

test("Earth's analemma passes the solstice and equation-of-time checks", () => {
  const report = runChecks(analemma);
  assert.equal(report.ok, true, report.fixes.join("\n"));
  const eot = report.checks.find((check) => check.id === "earth-analemma");
  assert.match(eot?.detail ?? "", /-14|16/);
});

test("a circular orbit is not Earth's equation of time", () => {
  const report = runChecks(analemma, { params: { eccentricity: 0 } });
  assert.ok(failedIds(report).includes("earth-analemma"));
  const solstice = report.checks.find((check) => check.id === "solstice-bound");
  assert.equal(solstice?.ok, true);
  assertFixes(report, /eccentricity|obliquityDeg/);
});

test("the small-angle declination is not arcsin(sin ε sin λ)", () => {
  const report = runChecks(analemma, { params: { declinationMode: 1 } });
  assert.ok(failedIds(report).includes("declination-law"));
  assertFixes(report, /declinationMode/);
  assert.match(report.fixes.join("\n"), /arcsin/);
});

test("skipping Kepler's equation drops the orbital clock", () => {
  const report = runChecks(analemma, { params: { orbitModel: 1 } });
  assert.ok(failedIds(report).includes("kepler-equation"));
  assertFixes(report, /orbitModel/);
  assert.match(report.fixes.join("\n"), /E − e sin E|Kepler/);
});

test("a large eccentricity leaves the second-order equation of center", () => {
  const report = runChecks(analemma, { params: { eccentricity: 0.2 } });
  assert.ok(failedIds(report).includes("equation-of-center"));
  assertFixes(report, /eccentricity/);
  assert.match(report.fixes.join("\n"), /2e sin M|5\/4/);
});

test("Kepler's ellipse at e = 0.55 passes equal areas and vis-viva", () => {
  const report = runChecks(kepler);
  assert.equal(report.ok, true, report.fixes.join("\n"));
});

test("a sideways push breaks equal areas and angular momentum", () => {
  const report = runChecks(kepler, { params: { tangential: 0.15 } });
  for (const id of ["equal-areas", "angular-momentum"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /tangential/);
  assert.match(report.fixes.join("\n"), /L\/2|angular momentum|dA\/dt/);
});

test("a central force that is not inverse square keeps equal areas and loses vis-viva", () => {
  const report = runChecks(kepler, { params: { forceExponent: 2.6 } });
  assert.equal(report.checks.find((check) => check.id === "equal-areas")?.ok, true);
  assert.equal(report.checks.find((check) => check.id === "angular-momentum")?.ok, true);
  for (const id of ["vis-viva", "kepler-sector"]) {
    assert.ok(failedIds(report).includes(id), id);
  }
  assertFixes(report, /forceExponent/);
  assert.match(report.fixes.join("\n"), /2\/r|inverse square|α = 2|forceExponent/);
});

test("explicit Euler does not keep Kepler's equal areas", () => {
  const report = runChecks(kepler, { params: { integrator: 1 } });
  assert.ok(failedIds(report).includes("equal-areas"));
  assert.ok(failedIds(report).includes("energy-conservation"));
  assertFixes(report, /integrator/);
});
