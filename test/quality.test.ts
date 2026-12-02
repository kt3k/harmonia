import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fail, runAllChecks, runChecks } from "../src/core/check.js";
import { gilt, ink, mist, oxide, prussian, verdant } from "../src/core/palette.js";
import {
  ATLAS,
  auditReadingShell,
  auditSpecimen,
  auditStylesheet,
  QUALITY,
  readAtlasCss,
  readReadingShell,
  type QualityWarning,
} from "../src/core/quality.js";
import { writeReview } from "../src/core/review.js";
import { sceneToSvg, type Scene } from "../src/core/scene.js";
import { specimens } from "../src/specimens/registry.js";
import { defaultsFrom, type AnySpecimen, type CheckDef, type ParamSpec, type Stage } from "../src/specimens/types.js";

test("the published plates have no unwaived quality warnings", () => {
  const report = runAllChecks(specimens);
  assert.equal(report.ok, true);
  assert.equal(report.qualityOk, true, JSON.stringify(report.design.warnings.concat(report.results.flatMap((item) => item.warnings)), null, 2));
  assert.equal(report.design.warnings.length, 0);
  for (const result of report.results) {
    assert.equal(result.warnings.length, 0, result.specimen);
    assert.equal(result.qualityOk, true);
  }
  for (const specimen of specimens) {
    const survey = auditSpecimen(specimen);
    for (const stage of survey.stages) {
      assert.ok(stage.hero >= QUALITY.heroMin, `${specimen.id}/${stage.stage} hero ${stage.hero}`);
      assert.ok(stage.marks >= QUALITY.marksMin, `${specimen.id}/${stage.stage}`);
      for (const sweep of stage.sweeps) {
        assert.ok(sweep.delta >= QUALITY.sweepMin, `${specimen.id}/${stage.stage}/${sweep.control} ${sweep.delta}`);
      }
    }
  }
});

test("a broken law still fails with Fix: and does not invent a craft warning", () => {
  const phyllotaxis = specimens[0];
  assert.ok(phyllotaxis);
  const report = runChecks(phyllotaxis, { params: { angleDeg: 90 } });
  assert.equal(report.ok, false);
  assert.equal(report.qualityOk, true);
  assert.match(report.fixes[0] ?? "", /^Fix:/);
  assert.equal(report.warnings.length, 0);
});

test("a law failure and a quality warning are reported separately", () => {
  const specimen = plate({
    compose: () => ({ main: lonely(), caption: "Fig." }),
    checks: [
      {
        id: "kept",
        kind: "identity",
        title: "The gain stays at 1",
        law: "g = 1",
        run: ({ params }) =>
          params.gain === 1
            ? { ok: true, detail: "g = 1" }
            : fail("The gain left 1.", "Fix: Set gain back to 1. The recipe is g = 1."),
      },
    ],
  });
  const report = runChecks(specimen, { params: { gain: 0 } });
  assert.equal(report.ok, false);
  assert.match(report.fixes[0] ?? "", /^Fix: Set gain back to 1/);
  assert.equal(report.qualityOk, false);
  assert.ok(report.warnings.some((warning) => warning.id === "scene_sparse"));
  assert.ok(report.warnings.every((warning) => warning.fix.startsWith("Fix:")));
  assert.ok(!report.fixes.some((fix) => fix.includes("scene_sparse")));
});

test("sparse, dense, clipped, overlapping, and undersized labels are measured", () => {
  const sparse = auditSpecimen(plate({ compose: () => ({ main: lonely(), caption: "Fig." }) }));
  assertWarning(sparse.warnings, "scene_sparse", { unit: "marks" });

  const dense = auditSpecimen(plate({
    compose: () => ({
      main: {
        bounds: { xMin: -1, xMax: 1, yMin: -1, yMax: 1 },
        items: [{ op: "dots", points: Array.from({ length: 2500 }, (_, i) => ({ x: (i % 50) / 25 - 1, y: Math.floor(i / 50) / 50 - 1, r: 0.01, fill: prussian })) }],
      },
      caption: "Fig.",
    }),
  }));
  const packed = assertWarning(dense.warnings, "scene_dense");
  assert.ok(packed.measured > packed.threshold);

  const overlap = auditSpecimen(plate({
    compose: () => ({
      main: {
        ...rich(1),
        labels: [
          { text: "Amplitude", x: 0, y: 0, size: 16, fill: ink, anchor: "middle" },
          { text: "Phase", x: 0, y: 0, size: 16, fill: ink, anchor: "middle" },
        ],
      },
      caption: "Fig.",
    }),
  }));
  const hit = assertWarning(overlap.warnings, "label_overlap", { unit: "px^2" });
  assert.ok(hit.measured > QUALITY.labelOverlapPx2);

  const clipped = auditSpecimen(plate({
    compose: () => ({
      main: {
        ...rich(1),
        labels: [{ text: "This label runs out of the frame entirely", x: 2, y: 0, size: 16, fill: ink, anchor: "start" }],
      },
      caption: "Fig.",
    }),
  }));
  const clip = assertWarning(clipped.warnings, "label_clipped", { unit: "px" });
  assert.ok(clip.measured > QUALITY.clipPx);

  const tiny = auditSpecimen(plate({
    compose: () => ({
      main: { ...rich(1), labels: [{ text: "x", x: 0, y: 0, size: 8, fill: ink }] },
      caption: "Fig.",
    }),
  }));
  const type = assertWarning(tiny.warnings, "type_below_floor", { unit: "px" });
  assert.equal(type.measured, 8);
  assert.equal(type.threshold, QUALITY.labelMinPx);

  const svg = sceneToSvg(
    { ...rich(1), labels: [{ text: "Radius", x: 0, y: 0.4, size: 16, fill: ink }] },
    { width: 200, height: 200, pad: 26 },
  );
  assert.match(svg, /<text[^>]*>Radius<\/text>/);
});

test("neon ink, a flat stroke, an inert control, and a missing bridge are warnings", () => {
  const neon = auditSpecimen(plate({
    compose: (state) => {
      const gain = (state as { gain: number }).gain;
      const scene = rich(gain);
      scene.items.push({ op: "circle", x: 0.2 * gain, y: 0.2, r: 0.2, fill: "#39ff14" });
      return { main: scene, caption: "Fig." };
    },
  }));
  const banned = assertWarning(neon.warnings, "palette_banned", { unit: "rgb" });
  assert.ok(banned.measured > QUALITY.paletteDistance);

  const flat = auditSpecimen(plate({
    compose: (state) => {
      const gain = (state as { gain: number }).gain;
      const scene: Scene = {
        bounds: { xMin: -2, xMax: 2, yMin: -2, yMax: 2 },
        items: [
          { op: "line", x1: -1.5, y1: -1 * gain, x2: 1.5, y2: -0.4, stroke: prussian, width: 1.5 },
          { op: "line", x1: -1.5, y1: 0, x2: 1.5 * gain, y2: 0.2, stroke: oxide, width: 1.5 },
          { op: "line", x1: -1.5, y1: 1, x2: 1.5, y2: 0.6 * gain, stroke: verdant, width: 1.5 },
          { op: "circle", x: 0, y: 0, r: 0.15, fill: gilt },
        ],
      };
      return { main: scene, caption: "Fig." };
    },
  }));
  assertWarning(flat.warnings, "stroke_flat");

  const inert = auditSpecimen(plate({
    compose: () => ({ main: rich(1), caption: "Fig." }),
    metrics: () => [{ id: "gain", label: "Gain", display: "1.00 m/s", value: 1 }],
  }));
  const sweep = assertWarning(inert.warnings, "sweep_inert");
  assert.ok(sweep.measured < QUALITY.sweepMin);
  assert.equal(sweep.threshold, QUALITY.sweepMin);

  const dumped = auditSpecimen(plate({
    stages: [
      stage("ask", { prose: "Too short to carry a reader.", law: undefined, hint: undefined }),
      stage("move"),
      stage("leave"),
    ],
  }));
  assertWarning(dumped.warnings, "bridge_missing");
});

test("too few openings and a missing unit are warnings", () => {
  const few = auditSpecimen(plate({ stages: [stage("only", { presets: ["hold", "aside"] })] }));
  const openings = assertWarning(few.warnings, "openings_few");
  assert.equal(openings.measured, 1);
  assert.equal(openings.threshold, QUALITY.openingsMin);

  const bare = auditSpecimen(plate({
    metrics: () => [{ id: "gain", label: "x", display: "1", value: 1 }],
  }));
  assertWarning(bare.warnings, "metric_unlabeled");
  assertWarning(bare.warnings, "metric_unit_missing");
});

test("the fixture plate is clean until a test breaks one rule", () => {
  const survey = auditSpecimen(plate());
  assert.deepEqual(survey.warnings.map((warning) => `${warning.id} ${warning.scope}`), []);
});

test("a waiver with a rationale keeps the warning, and a short note does not", () => {
  const rationale = "The single mark is the specimen: a lone test mass, and the caption names it.";
  const moving = (state: unknown) => ({
    main: {
      bounds: { xMin: -2, xMax: 2, yMin: -2, yMax: 2 },
      items: [{ op: "circle" as const, x: ((state as { gain: number }).gain ?? 1) - 1, y: 0, r: 0.05, fill: oxide }],
    },
    caption: "Fig.",
  });
  const waived = auditSpecimen(plate({
    compose: moving,
    qualityWaivers: [{ id: "scene_sparse", rationale }],
  }));
  assert.ok(waived.warnings.some((warning) => warning.id === "hero_small"));
  assert.ok(waived.waived.some((warning) => warning.id === "scene_sparse" && warning.rationale === rationale));
  const report = runChecks(plate({
    compose: moving,
    qualityWaivers: [
      { id: "scene_sparse", rationale },
      { id: "hero_small", rationale },
    ],
  }));
  assert.equal(report.ok, true);
  assert.equal(report.qualityOk, true);

  const shrugged = auditSpecimen(plate({
    compose: () => ({ main: lonely(), caption: "Fig." }),
    qualityWaivers: [{ id: "scene_sparse", rationale: "fine" }],
  }));
  assert.ok(shrugged.warnings.some((warning) => warning.id === "scene_sparse"));
  assert.equal(shrugged.waived.length, 0);

  const scoped = auditSpecimen(plate({
    compose: () => ({ main: rich(1), caption: "Fig." }),
    metrics: () => [{ id: "gain", label: "Gain", display: "1.00 m/s", value: 1 }],
    qualityWaivers: [{ id: "sweep_inert", scope: "sample/move/gain", rationale }],
  }));
  assert.ok(scoped.warnings.some((warning) => warning.id === "sweep_inert" && warning.scope !== "sample/move/gain"));
  assert.ok(scoped.waived.some((warning) => warning.scope === "sample/move/gain"));
});

test("stylesheet floors catch faint type, a dark ground, and a decorative gradient", () => {
  const css = readAtlasCss();
  assert.equal(auditStylesheet(css).length, 0);
  assert.equal(auditReadingShell(readReadingShell()).length, 0);

  const tiny = css.replace("font-size: 15px;", "font-size: 9px;");
  const type = assertWarning(auditStylesheet(tiny), "type_below_floor");
  assert.equal(type.measured, 9);

  const dark = css.replace(ATLAS.paper, "#12151c");
  assertWarning(auditStylesheet(dark), "ground_dark");
  assertWarning(auditStylesheet(dark), "contrast_below_floor");

  const washed = `${css}\n.frame { background-image: linear-gradient(#1b1714, #8d3b2f); }\n`;
  assertWarning(auditStylesheet(washed), "gradient_unmotivated");

  const shadow = `${css}\n.frame { box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); }\n`;
  assertWarning(auditStylesheet(shadow), "shadow_unmotivated");

  const dumped = `<p class="fold law-fold"></p><p class="prose"></p>`;
  assertWarning(auditReadingShell(dumped), "formula_dump");
});

test("review sheets cover the desktop frame, the 360px column, the trial, and the index", () => {
  const out = mkdtempSync(path.join(tmpdir(), "harmonia-review-"));
  const written = writeReview(out);
  assert.equal(written.ok, true);
  assert.equal(written.qualityOk, true);
  assert.equal(written.warnings, 0);
  const html = readFileSync(path.join(out, "index.html"), "utf8");
  assert.match(html, /data-viewport="360"/);
  assert.match(html, /trial variant/);
  assert.match(html, /out of 10/);
  for (const specimen of specimens) {
    assert.ok(html.includes(specimen.id), specimen.id);
    assert.ok(html.includes(specimen.meta.title));
  }
  const withoutNamespace = html.replaceAll("http://www.w3.org/2000/svg", "");
  assert.equal(/https?:\/\//i.test(withoutNamespace), false);
  const measurements = JSON.parse(readFileSync(path.join(out, "measurements.json"), "utf8")) as { qualityOk: boolean; specimens: Array<{ id: string; stages: unknown[] }> };
  assert.equal(measurements.qualityOk, true);
  assert.deepEqual(
    measurements.specimens.map((item) => item.id),
    [
      "phyllotaxis",
      "fourier",
      "resonance",
      "lissajous",
      "chladni",
      "wallpaper",
      "pendulum",
      "twoslit",
      "logistic",
      "epicycloid",
      "analemma",
      "kepler",
    ],
  );
  assert.ok(measurements.specimens.every((item) => item.stages.length >= 3));
});

test("the skill names the same floors the audit enforces", () => {
  const spec = readFileSync("skills/harmonia/references/spec.md", "utf8");
  const review = readFileSync("skills/harmonia/references/review.md", "utf8");
  const skill = readFileSync("skills/harmonia/SKILL.md", "utf8");
  const note = readFileSync("REVIEW.md", "utf8");
  assert.match(spec, /BANNED by default/);
  assert.match(spec, /append/i);
  for (const token of ["4.5:1", "1.7:1", "0.40", "0.02", "2400", "12000", "1.35", "13px", "15px", "34px", "10px", "360", "qualityWaivers"]) {
    assert.ok(spec.includes(token), token);
  }
  assert.match(review, /out of 10/);
  assert.match(review, /P0/);
  assert.match(review, /360/);
  assert.match(review, /REVIEW\.md/);
  assert.match(review, /location \/ problem/);
  assert.match(skill, /references\/spec\.md/);
  assert.match(skill, /references\/review\.md/);
  assert.match(readFileSync("README.md", "utf8"), /skills\/harmonia\/SKILL\.md/);
  assert.match(readFileSync("docs/design.md", "utf8"), /skills\/harmonia\/SKILL\.md/);
  assert.match(note, /weakest/i);
  assert.match(note, /P0/);
  assert.doesNotMatch(note, /\b\d+\s*\/\s*10\b/);
  assert.equal(note.includes("1.72"), true);
});

function assertWarning(warnings: QualityWarning[], id: string, fields?: { unit?: string }): QualityWarning {
  const warning = warnings.find((item) => item.id === id);
  assert.ok(warning, `${id} missing from ${warnings.map((item) => item.id).join(", ")}`);
  assert.equal(warning.severity, "warn");
  assert.match(warning.fix, /^Fix:/);
  assert.equal(typeof warning.measured, "number");
  assert.equal(typeof warning.threshold, "number");
  if (fields?.unit) assert.equal(warning.unit, fields.unit);
  return warning;
}

function lonely(): Scene {
  return {
    bounds: { xMin: -2, xMax: 2, yMin: -2, yMax: 2 },
    items: [{ op: "circle", x: 0, y: 0, r: 0.05, fill: oxide }],
  };
}

function rich(gain: number): Scene {
  return {
    bounds: { xMin: -2, xMax: 2, yMin: -2, yMax: 2 },
    items: [
      { op: "line", x1: -1.6, y1: 0, x2: 1.6, y2: 0, stroke: mist, width: 1.1, opacity: 0.9 },
      { op: "polyline", points: [[-1.2, -0.4], [0, 0.9 * gain], [1.2, -0.3]], stroke: prussian, width: 2.2 },
      { op: "circle", x: 0.8 * gain, y: 0.2, r: 0.12, fill: oxide },
      { op: "arrow", x1: -0.2, y1: -0.2, x2: 0.7, y2: 0.5 * gain, stroke: oxide, width: 1.5 },
    ],
  };
}

const prose = "A point moves along the plate as the gain changes, and the plain account says what the mark is doing before the formula is opened.";
const prompt = "What happens to the mark when the gain changes?";
const note = "g is the gain in metres per second. The mark leaves the center as g grows.";

function stage(id: string, patch?: Partial<Stage>): Stage {
  return {
    id,
    kicker: "Opening",
    title: "Watch the mark",
    prompt,
    prose,
    hint: "The folded clue names the gain before the formula does.",
    law: { title: "The gain", expression: "x = g t", note },
    pin: { gain: 1 },
    controls: id === "ask" ? [] : ["gain"],
    presets: id === "leave" ? ["hold", "aside"] : ["hold"],
    watch: ["gain"],
    caption: "Fig. The mark and the axis.",
    ...patch,
  };
}

function plate(patch?: {
  stages?: Stage[];
  compose?: AnySpecimen["compose"];
  metrics?: AnySpecimen["metrics"];
  checks?: Array<CheckDef<Record<string, number>, unknown>>;
  qualityWaivers?: AnySpecimen["qualityWaivers"];
}): AnySpecimen {
  const params: ParamSpec[] = [
    {
      id: "gain",
      label: "Gain g",
      hint: "Scales the mark the opening asks you to watch.",
      min: 0,
      max: 2,
      step: 0.1,
      default: 1,
      digits: 1,
      unit: "m/s",
    },
  ];
  const stages = patch?.stages ?? [stage("ask"), stage("move"), stage("leave")];
  const meta = {
    id: "sample",
    plate: "T",
    title: "A sample plate",
    latin: "Specimen",
    summary: "A mark moves with the gain, and a second preset sets that gain aside.",
    citation: "A fixture for the quality audit.",
    params,
    stages,
    presets: [
      { id: "hold", label: "Hold", blurb: "The verified gain.", params: { gain: 1 } },
      { id: "aside", label: "Set aside", blurb: "The gain leaves the verified point.", params: { gain: 0 } },
    ],
    previewStage: 0,
  };
  const defaults = defaultsFrom(params);
  return {
    id: meta.id,
    meta,
    defaults,
    seed: 1,
    simulate: (next) => ({ gain: next.gain ?? 1 }),
    compose: patch?.compose ?? ((state) => ({ main: rich((state as { gain: number }).gain), caption: "Fig." })),
    metrics: patch?.metrics ?? ((state) => {
      const gain = (state as { gain: number }).gain;
      return [{ id: "gain", label: "Gain", display: `${gain.toFixed(2)} m/s`, value: gain }];
    }),
    checks: patch?.checks ?? [],
    timebase: () => null,
    qualityWaivers: patch?.qualityWaivers,
  };
}
