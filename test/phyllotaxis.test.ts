import assert from "node:assert/strict";
import { test } from "node:test";
import { runChecks } from "../src/core/check.js";
import { GOLDEN_ANGLE_DEG } from "../src/core/numbers.js";
import { phyllotaxis } from "../src/specimens/phyllotaxis/index.js";
import { simulateTamperedRadial } from "../src/specimens/phyllotaxis/checks.js";

test("golden-angle phyllotaxis passes every check", () => {
  const report = runChecks(phyllotaxis);
  assert.equal(report.ok, true, report.fixes.join("\n"));
  assert.ok(report.checks.length >= 6);
  assert.equal(report.fixes.length, 0);
  for (const check of report.checks) assert.equal(check.ok, true, check.id);
});

test("a right-angle divergence breaks the parastichies and returns a Fix", () => {
  const report = runChecks(phyllotaxis, { params: { angleDeg: 90 } });
  assert.equal(report.ok, false);
  const ids = failedIds(report);
  assert.ok(ids.includes("golden-angle"));
  assert.ok(ids.includes("fibonacci-parastichy"));
  assert.ok(ids.includes("angular-uniqueness"));
  for (const fix of report.fixes) {
    assert.match(fix, /^Fix:/);
    assert.match(fix, /angleDeg|golden angle|3−√5|3-√5/);
  }
  const golden = report.checks.find((check) => check.id === "golden-angle");
  assert.match(golden?.fix ?? "", /137\.507764/);
});

test("137.5° is a rounding of the golden angle, and at large n the angles collide", () => {
  const report = runChecks(phyllotaxis, { params: { angleDeg: 137.5, count: 420 } });
  assert.equal(report.ok, false);
  const ids = failedIds(report);
  assert.ok(ids.includes("golden-angle"));
  assert.ok(ids.includes("angular-uniqueness"));
});

test("a radius proportional to n breaks equal area", () => {
  const report = runChecks(phyllotaxis, { params: { radialExponent: 1 } });
  assert.equal(report.ok, false);
  const area = report.checks.find((check) => check.id === "equal-area");
  assert.equal(area?.ok, false);
  assert.match(area?.fix ?? "", /^Fix:/);
  assert.match(area?.fix ?? "", /radialExponent/);
  assert.match(area?.fix ?? "", /1\/2|√n/);
  const golden = report.checks.find((check) => check.id === "golden-angle");
  assert.equal(golden?.ok, true);
});

test("shifting a coordinate fails the radial-law check", () => {
  const report = runChecks(phyllotaxis, { simulate: simulateTamperedRadial });
  const radial = report.checks.find((check) => check.id === "radial-identity");
  assert.equal(radial?.ok, false);
  assert.match(radial?.fix ?? "", /^Fix:/);
  assert.match(radial?.fix ?? "", /radialExponent|n\^/);
});

test("the default divergence is the golden-angle constant itself", () => {
  assert.ok(Math.abs(phyllotaxis.defaults.angleDeg - GOLDEN_ANGLE_DEG) < 1e-12);
});

function failedIds(report: { checks: Array<{ id: string; ok: boolean }> }): string[] {
  return report.checks.filter((check) => !check.ok).map((check) => check.id);
}
