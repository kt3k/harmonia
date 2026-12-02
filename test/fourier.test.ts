import assert from "node:assert/strict";
import { test } from "node:test";
import { runChecks } from "../src/core/check.js";
import { GIBBS_CONSTANT, sineIntegral } from "../src/core/numbers.js";
import { fourier } from "../src/specimens/fourier/index.js";

test("Si(π) からギブズ定数が決まる", () => {
  assert.ok(Math.abs(sineIntegral(Math.PI) - 1.851937051982466) < 1e-12);
  assert.ok(Math.abs(GIBBS_CONSTANT - 1.1789797444721675) < 1e-12);
});

test("矩形波の部分和はギブズ現象の検定を通る", () => {
  const report = runChecks(fourier);
  assert.equal(report.ok, true, report.fixes.join("\n"));
  const gibbs = report.checks.find((check) => check.id === "gibbs-overshoot");
  assert.equal(gibbs?.ok, true);
  assert.match(gibbs?.detail ?? "", /1\.17/);
});

test("偶数次を混ぜると対称性が壊れ Fix が式を示す", () => {
  const report = runChecks(fourier, { params: { harmonicMode: 1, terms: 24 } });
  assert.equal(report.ok, false);
  const symmetry = report.checks.find((check) => check.id === "reflection-symmetry");
  assert.equal(symmetry?.ok, false);
  assert.match(symmetry?.fix ?? "", /^Fix:/);
  assert.match(symmetry?.fix ?? "", /harmonicMode/);
  assert.match(symmetry?.fix ?? "", /f\(π−x\)=f\(x\)|4\/\(π n\)/);
  const coeff = report.checks.find((check) => check.id === "coefficient-law");
  assert.equal(coeff?.ok, false);
});

test("σ 因子は過衝を消し、古典的部分和の検定に落ちる", () => {
  const report = runChecks(fourier, { params: { sigma: 1, terms: 64 } });
  assert.equal(report.ok, false);
  const gibbs = report.checks.find((check) => check.id === "gibbs-overshoot");
  assert.equal(gibbs?.ok, false);
  assert.match(gibbs?.fix ?? "", /^Fix:/);
  assert.match(gibbs?.fix ?? "", /sigma=0|Si\(π\)|sinc/);
});

test("減衰を止めると部分和が発散する", () => {
  const report = runChecks(fourier, { params: { decay: 0, terms: 32 } });
  assert.equal(report.ok, false);
  const bounded = report.checks.find((check) => check.id === "bounded");
  assert.equal(bounded?.ok, false);
  assert.match(bounded?.fix ?? "", /^Fix:/);
  assert.match(bounded?.fix ?? "", /decay/);
});

test("項が少なすぎるとギブズ極限に到達しない", () => {
  const report = runChecks(fourier, { params: { terms: 1 } });
  assert.equal(report.ok, false);
  const gibbs = report.checks.find((check) => check.id === "gibbs-overshoot");
  assert.equal(gibbs?.ok, false);
  assert.match(gibbs?.fix ?? "", /terms/);
});
