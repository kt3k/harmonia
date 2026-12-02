import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const japanese = /[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;

test("source and docs contain no Japanese text", () => {
  const hits: string[] = [];
  for (const root of ["src", "test", "docs", "skills", "README.md", "REVIEW.md", "package.json", ".github"]) {
    walk(root, hits);
  }
  assert.deepEqual(hits, [], hits.join("\n"));
});

function walk(target: string, hits: string[]): void {
  const stat = statSync(target);
  if (stat.isDirectory()) {
    for (const name of readdirSync(target)) walk(path.join(target, name), hits);
    return;
  }
  if (!/\.(ts|css|md|json|yml|html)$/.test(target)) return;
  const lines = readFileSync(target, "utf8").split("\n");
  lines.forEach((line, index) => {
    if (japanese.test(line)) hits.push(`${target}:${index + 1}: ${line.trim()}`);
  });
}
