import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { buildSite } from "../src/build/site.js";
import { verifySite } from "../src/verify/site.js";

const tsx = path.join("node_modules", ".bin", "tsx");

function run(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(tsx, ["src/cli.ts", ...args], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test("check --json は三つの標本を pass で返す", () => {
  const result = run(["check", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout) as { ok: boolean; results: Array<{ specimen: string; ok: boolean; fixes: string[] }> };
  assert.equal(report.ok, true);
  assert.deepEqual(
    report.results.map((item) => item.specimen),
    ["phyllotaxis", "fourier", "resonance"],
  );
  assert.ok(report.results.every((item) => item.ok && item.fixes.length === 0));
});

test("崩した開度の check --json は失敗し Fix: を返す", () => {
  const result = run(["check", "phyllotaxis", "--json", "--set", "angleDeg=90"]);
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout) as { ok: boolean; results: Array<{ ok: boolean; fixes: string[] }> };
  assert.equal(report.ok, false);
  assert.match(result.stdout, /Fix:/);
  assert.match(report.results[0]?.fixes[0] ?? "", /黄金角|3−√5|137\.507764/);
});

test("build した HTML は自己完結で、索引の図はシミュレーション由来", () => {
  const out = mkdtempSync(path.join(tmpdir(), "harmonia-"));
  return buildSite(out).then((built) => {
    const report = verifySite(built.outDir);
    assert.equal(report.ok, true, report.problems.join("\n"));
    assert.equal(report.pages.length, 4);
  });
});
