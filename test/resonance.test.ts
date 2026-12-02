import assert from "node:assert/strict";
import { test } from "node:test";
import { runChecks } from "../src/core/check.js";
import { resonance } from "../src/specimens/resonance/index.js";
import type { ResonanceState } from "../src/specimens/resonance/simulate.js";

test("the inverse square and the 3:2 resonance pass the checks", () => {
  const report = runChecks(resonance);
  assert.equal(report.ok, true, report.fixes.join("\n"));
  for (const id of ["energy-conservation", "angular-momentum", "runge-lenz", "orbit-closure", "analytic-agreement", "resonance-lock", "relative-closure"]) {
    assert.equal(report.checks.find((check) => check.id === id)?.ok, true, id);
  }
});

test("explicit Euler breaks energy conservation, and the Fix names Verlet", () => {
  const report = runChecks(resonance, { params: { integrator: 1, periods: 4, stepsPerPeriod: 1800 } });
  assert.equal(report.ok, false);
  const energy = report.checks.find((check) => check.id === "energy-conservation");
  assert.equal(energy?.ok, false);
  assert.match(energy?.fix ?? "", /^Fix:/);
  assert.match(energy?.fix ?? "", /Euler|integrator=0|Verlet/);
  assert.match(energy?.fix ?? "", /H = \|v\|/);
});

test("leaving the force law frees the Runge–Lenz vector while energy remains", () => {
  const report = runChecks(resonance, { params: { forceExponent: 2.4, integrator: 0 } });
  assert.equal(report.ok, false);
  assert.equal(report.checks.find((check) => check.id === "energy-conservation")?.ok, true);
  assert.equal(report.checks.find((check) => check.id === "angular-momentum")?.ok, true);
  const runge = report.checks.find((check) => check.id === "runge-lenz");
  assert.equal(runge?.ok, false);
  assert.match(runge?.fix ?? "", /^Fix:/);
  assert.match(runge?.fix ?? "", /forceExponent=2\.4/);
  assert.match(runge?.fix ?? "", /A=\(v×L\)\/GM|Runge–Lenz/);
  assert.equal(report.checks.find((check) => check.id === "orbit-closure")?.ok, false);
});

test("detuning the resonance sets σ circulating", () => {
  const report = runChecks(resonance, { params: { resonanceDetune: 0.05 } });
  assert.equal(report.ok, false);
  const lock = report.checks.find((check) => check.id === "resonance-lock");
  assert.equal(lock?.ok, false);
  assert.match(lock?.fix ?? "", /^Fix:/);
  assert.match(lock?.fix ?? "", /resonanceDetune/);
  assert.match(lock?.fix ?? "", /\(3\/2\)/);
  assert.match(lock?.fix ?? "", /σ|sigma/i);
  assert.equal(report.checks.find((check) => check.id === "relative-closure")?.ok, false);
  assert.equal(report.checks.find((check) => check.id === "energy-conservation")?.ok, true);
});

test("a coarse step fails the numerical-error check", () => {
  const report = runChecks(resonance, { params: { stepsPerPeriod: 40, periods: 2, integrator: 0, forceExponent: 2 } });
  assert.equal(report.ok, false);
  const analytic = report.checks.find((check) => check.id === "analytic-agreement");
  assert.equal(analytic?.ok, false);
  assert.match(analytic?.fix ?? "", /^Fix:/);
  assert.match(analytic?.fix ?? "", /stepsPerPeriod|x=a\(cos E/);
});

test("a diverged trajectory returns a divergence Fix", () => {
  const report = runChecks(resonance, {
    simulate: (params, seed) => {
      const state = resonance.simulate(params, seed);
      const blown: ResonanceState = { ...state, diverged: true, maxRadius: 80, energyDrift: Number.POSITIVE_INFINITY };
      return blown;
    },
  });
  const row = report.checks.find((check) => check.id === "no-divergence");
  assert.equal(row?.ok, false);
  assert.match(row?.fix ?? "", /^Fix:/);
  assert.match(row?.kind, /divergence/);
});
