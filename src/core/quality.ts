import fs from "node:fs";
import path from "node:path";
import { gilt, ink, mist, oxide, paper, prussian, verdant } from "./palette.js";
import { repoRoot } from "./paths.js";
import { fitWorld, type Scene, type SceneLabel } from "./scene.js";
import type { AnySpecimen, QualityWaiver, Stage } from "../specimens/types.js";
import { mergeParams } from "../specimens/types.js";

/**
 * Numeric floors for the atlas. The prose in skills/harmonia/references/spec.md
 * names these same values. A warning reports the measurement against the floor.
 */
export const QUALITY = {
  openingsMin: 3,
  openingsMax: 8,
  presetsMin: 2,
  controlsMax: 4,
  proseMin: 80,
  promptMin: 24,
  bridgeMin: 24,
  hintMin: 12,
  labelMinPx: 13,
  largeTypePx: 18,
  typeAbsoluteMinPx: 10,
  contrastText: 4.5,
  contrastLarge: 3,
  contrastMark: 3,
  contrastGuide: 1.7,
  heroMin: 0.4,
  marksMin: 3,
  marksMax: 2400,
  verticesMax: 12000,
  sweepMin: 0.02,
  labelOverlapPx2: 4,
  clipPx: 1,
  paletteDistance: 8,
  strokeRatioMin: 1.35,
  strokeWidthsMax: 5,
  guideOpacity: 0.7,
  waiverMin: 24,
  groundLuminanceMin: 0.4,
  figureWidth: 720,
  figurePad: 26,
  charEm: 0.5,
} as const;

export const ATLAS = {
  paper: "#f4efe6",
  paper2: "#e7e0d1",
  sheet: paper,
  ink,
  inkSoft: "#4e463c",
  rule: "#d3c8b4",
  oxide,
  verdant,
  gilt,
  prussian,
  mist,
} as const;

const FIGURE_COLORS = [ATLAS.ink, ATLAS.oxide, ATLAS.verdant, ATLAS.gilt, ATLAS.prussian, ATLAS.mist, ATLAS.sheet, ATLAS.paper];

const BANNED_COPY = [
  "unlock",
  "seamless",
  "supercharge",
  "game-changer",
  "game changer",
  "revolutionize",
  "revolutionise",
  "effortless",
];

export type QualityWarning = {
  id: string;
  severity: "warn";
  title: string;
  scope: string;
  measured: number;
  threshold: number;
  unit: string;
  detail: string;
  fix: string;
  waived?: boolean;
  rationale?: string;
};

export type SweepReading = { control: string; delta: number };

export type StageReading = {
  stage: string;
  marks: number;
  vertices: number;
  hero: number;
  minContrast: number;
  sweeps: SweepReading[];
};

export type PlateSurvey = {
  warnings: QualityWarning[];
  waived: QualityWarning[];
  stages: StageReading[];
};

type RGB = [number, number, number];

export function auditSpecimen(specimen: AnySpecimen): PlateSurvey {
  const found: QualityWarning[] = [];
  const stages: StageReading[] = [];
  found.push(...auditCopy(specimen));
  found.push(...auditOpenings(specimen));
  try {
    const state = specimen.simulate(specimen.defaults, specimen.seed);
    found.push(...auditMetrics(specimen, state, specimen.defaults));
  } catch (error) {
    found.push(problem("scene_unreadable", "The default scene cannot be drawn", specimen.id, 0, 1, "scenes", errorText(error), "Fix: simulate(defaults, seed) must return a state compose can draw."));
  }
  for (const stage of specimen.meta.stages) {
    const reading = auditStage(specimen, stage, found);
    stages.push(reading);
  }
  const applied = applyWaivers(found, specimen.qualityWaivers);
  return { warnings: applied.warnings, waived: applied.waived, stages };
}

export function applyWaivers(
  warnings: QualityWarning[],
  waivers: QualityWaiver[] | undefined,
): { warnings: QualityWarning[]; waived: QualityWarning[] } {
  const open: QualityWarning[] = [];
  const waived: QualityWarning[] = [];
  for (const warning of warnings) {
    const match = (waivers ?? []).find((waiver) => {
      if (waiver.id !== warning.id) return false;
      if (waiver.scope !== undefined && waiver.scope !== warning.scope) return false;
      return waiver.rationale.trim().length >= QUALITY.waiverMin;
    });
    if (!match) open.push(warning);
    else waived.push({ ...warning, waived: true, rationale: match.rationale.trim() });
  }
  return { warnings: sortWarnings(open), waived: sortWarnings(waived) };
}

export function auditStylesheet(css: string): QualityWarning[] {
  const found: QualityWarning[] = [];
  const rules = parseRules(css);
  found.push(...auditTypeScale(rules));
  found.push(...auditAbsoluteType(rules));
  found.push(...auditPaletteLock(css));
  found.push(...auditFaces(css));
  found.push(...auditEffects(rules));
  found.push(...auditWhitespace(rules));
  return sortWarnings(found);
}

export function auditReadingShell(source: string): QualityWarning[] {
  const found: QualityWarning[] = [];
  const proseAt = source.indexOf('class="prose"');
  const lawAt = source.indexOf('class="fold law-fold"');
  if (proseAt < 0 || lawAt < 0 || proseAt > lawAt) {
    found.push(problem(
      "formula_dump",
      "The formula is not folded behind the plain account",
      "reading",
      proseAt < 0 || lawAt < 0 ? 0 : 1,
      1,
      "order",
      "The law sits in a details element after the prose, so a newcomer meets the picture and the words before the formula.",
      "Fix: Keep the plain account in <p class=\"prose\"> and put the formula in <details class=\"fold law-fold\"> after it.",
    ));
  } else if (!source.slice(Math.max(0, lawAt - 40), lawAt).includes("<details")) {
    found.push(problem(
      "formula_dump",
      "The formula is shown open",
      "reading",
      0,
      1,
      "order",
      "The law markup is not inside a details element.",
      "Fix: Wrap the formula in <details class=\"fold law-fold\"> so it stays folded until the reader opens it.",
    ));
  }
  if (!source.includes('class="presets"') || !source.includes('class="controls"')) {
    found.push(problem(
      "reading_order",
      "The opening is missing presets or controls",
      "reading",
      0,
      1,
      "regions",
      "An opening shows its presets and only the controls that opening allows.",
      "Fix: Keep a .presets row and a .controls form on the reading side of the plate.",
    ));
  }
  const autostart = source.includes("let playing = true") || !source.includes('class="transport" hidden');
  if (autostart) {
    found.push(problem(
      "playback_autostart",
      "Playback starts on its own",
      "reading",
      1,
      0,
      "flag",
      "The transport is hidden until there is something to scrub, and playing begins false.",
      "Fix: Start with let playing = false and mark the transport hidden. The reader presses Play.",
    ));
  }
  return sortWarnings(found);
}

export function readAtlasCss(): string {
  return fs.readFileSync(path.join(repoRoot(), "src/html/atlas.css"), "utf8");
}

export function readReadingShell(): string {
  return fs.readFileSync(path.join(repoRoot(), "src/html/mount.ts"), "utf8");
}

export function contrastRatio(foreground: string, background: string, opacity = 1): number {
  const fg = parseHex(foreground);
  const bg = parseHex(background);
  const o = Math.min(1, Math.max(0, opacity));
  const blended: RGB = [
    fg[0] * o + bg[0] * (1 - o),
    fg[1] * o + bg[1] * (1 - o),
    fg[2] * o + bg[2] * (1 - o),
  ];
  const hi = Math.max(relativeLuminance(blended), relativeLuminance(bg));
  const lo = Math.min(relativeLuminance(blended), relativeLuminance(bg));
  return (hi + 0.05) / (lo + 0.05);
}

function auditCopy(specimen: AnySpecimen): QualityWarning[] {
  const found: QualityWarning[] = [];
  const chunks: Array<[string, string]> = [
    ["summary", specimen.meta.summary],
    ...specimen.meta.stages.flatMap((stage) => [
      [`${stage.id}/prompt`, stage.prompt],
      [`${stage.id}/prose`, stage.prose],
      [`${stage.id}/hint`, stage.hint ?? ""],
      [`${stage.id}/note`, stage.law?.note ?? ""],
    ] as Array<[string, string]>),
  ];
  for (const [scope, text] of chunks) {
    const hit = bannedCopy(text);
    if (!hit) continue;
    found.push(problem(
      "copy_banned",
      "The prose uses a banned phrase",
      `${specimen.id}/${scope}`,
      1,
      0,
      "phrases",
      `The phrase “${hit}” is on the banned list.`,
      `Fix: Replace “${hit}” with a concrete statement of what the plate shows.`,
    ));
  }
  return found;
}

function auditOpenings(specimen: AnySpecimen): QualityWarning[] {
  const found: QualityWarning[] = [];
  const stages = specimen.meta.stages;
  const id = specimen.id;
  if (stages.length < QUALITY.openingsMin) {
    found.push(problem(
      "openings_few",
      "Too few guided openings",
      id,
      stages.length,
      QUALITY.openingsMin,
      "openings",
      `The plate has ${stages.length} openings.`,
      `Fix: Add openings until there are at least ${QUALITY.openingsMin}. Each one asks a question, answers it in plain words, and folds the formula.`,
    ));
  }
  if (stages.length > QUALITY.openingsMax) {
    found.push(problem(
      "openings_many",
      "The openings are a list, not a path",
      id,
      stages.length,
      QUALITY.openingsMax,
      "openings",
      `The plate has ${stages.length} openings.`,
      `Fix: Cut openings until there are at most ${QUALITY.openingsMax}. Keep the question, the picture, and the place where the law is set aside.`,
    ));
  }
  if (specimen.meta.presets.length < QUALITY.presetsMin) {
    found.push(problem(
      "presets_few",
      "Too few presets",
      id,
      specimen.meta.presets.length,
      QUALITY.presetsMin,
      "presets",
      `The plate defines ${specimen.meta.presets.length} presets.`,
      `Fix: Offer at least ${QUALITY.presetsMin} presets: one where the law holds, and one where it is set aside.`,
    ));
  }
  const departures = specimen.meta.presets.filter((preset) => departs(specimen, preset.params)).length;
  const holdings = specimen.meta.presets.filter((preset) => !departs(specimen, preset.params)).length;
  if (specimen.meta.presets.length > 0 && departures < 1) {
    found.push(problem(
      "preset_arc_flat",
      "No preset sets the law aside",
      id,
      departures,
      1,
      "presets",
      "Every preset repeats the default parameters.",
      "Fix: Add a preset whose parameters leave the verified point, and say in the blurb what was set aside.",
    ));
  }
  if (specimen.meta.presets.length > 0 && holdings < 1) {
    found.push(problem(
      "preset_holds_missing",
      "No preset returns to the verified point",
      id,
      holdings,
      1,
      "presets",
      "No preset matches the default parameters.",
      "Fix: Add a preset that restores the defaults, so the reader can return to the specimen check certifies.",
    ));
  }
  const widest = stages.reduce((max, stage) => Math.max(max, stage.presets.length), 0);
  if (stages.length > 0 && widest < 2) {
    found.push(problem(
      "preset_arc_hidden",
      "The reader never sees both presets on one opening",
      id,
      widest,
      2,
      "presets",
      `The widest opening offers ${widest} presets.`,
      "Fix: On the opening where the law is tested, offer at least 2 presets.",
    ));
  }
  let controlled = 0;
  for (const stage of stages) {
    if (stage.controls.length > 0) controlled += 1;
    if (stage.controls.length > QUALITY.controlsMax) {
      found.push(problem(
        "control_wall",
        "Too many controls on one opening",
        `${id}/${stage.id}`,
        stage.controls.length,
        QUALITY.controlsMax,
        "controls",
        `Opening ${stage.id} shows ${stage.controls.length} controls.`,
        `Fix: Keep at most ${QUALITY.controlsMax} controls on an opening. Move the rest to a later opening or behind the numerical disclosure.`,
      ));
    }
    for (const presetId of stage.presets) {
      if (!specimen.meta.presets.some((preset) => preset.id === presetId)) {
        found.push(problem(
          "preset_missing",
          "An opening names a preset that does not exist",
          `${id}/${stage.id}/${presetId}`,
          0,
          1,
          "presets",
          `Preset ${presetId} is not defined.`,
          `Fix: Define preset ${presetId}, or remove it from opening ${stage.id}.`,
        ));
      }
    }
    for (const controlId of stage.controls) {
      const spec = specimen.meta.params.find((item) => item.id === controlId);
      if (!spec) {
        found.push(problem(
          "control_unknown",
          "An opening names an unknown control",
          `${id}/${stage.id}/${controlId}`,
          0,
          1,
          "controls",
          `Parameter ${controlId} is not in the recipe.`,
          `Fix: Add ${controlId} to the parameter list, or remove it from opening ${stage.id}.`,
        ));
        continue;
      }
      if (spec.hint.trim().length < QUALITY.hintMin) {
        found.push(problem(
          "control_unlabeled",
          "A control has no plain-language hint",
          `${id}/${stage.id}/${controlId}`,
          spec.hint.trim().length,
          QUALITY.hintMin,
          "chars",
          `The hint for ${controlId} is ${spec.hint.trim().length} characters.`,
          `Fix: Write a hint of at least ${QUALITY.hintMin} characters that says what ${spec.label} changes.`,
        ));
      }
    }
    if (stage.prompt.trim().length < QUALITY.promptMin) {
      found.push(problem(
        "bridge_missing",
        "The opening has no question",
        `${id}/${stage.id}/prompt`,
        stage.prompt.trim().length,
        QUALITY.promptMin,
        "chars",
        `The prompt is ${stage.prompt.trim().length} characters.`,
        `Fix: Open ${stage.id} with a question of at least ${QUALITY.promptMin} characters.`,
      ));
    }
    if (stage.prose.trim().length < QUALITY.proseMin) {
      found.push(problem(
        "bridge_missing",
        "The formula is missing its plain account",
        `${id}/${stage.id}/prose`,
        stage.prose.trim().length,
        QUALITY.proseMin,
        "chars",
        `The prose is ${stage.prose.trim().length} characters.`,
        `Fix: Write a plain account of at least ${QUALITY.proseMin} characters before the formula on ${stage.id}.`,
      ));
    }
    const expression = stage.law?.expression?.replace(/<[^>]+>/g, "").trim() ?? "";
    const bridge = Math.max(stage.law?.note?.trim().length ?? 0, stage.hint?.trim().length ?? 0);
    if (expression.length < 3) {
      found.push(problem(
        "bridge_missing",
        "The opening has no formula",
        `${id}/${stage.id}/law`,
        expression.length,
        3,
        "chars",
        "The folded law has no expression.",
        `Fix: Add a folded formula on ${stage.id}, with a note that says what the symbols mean.`,
      ));
    } else if (bridge < QUALITY.bridgeMin) {
      found.push(problem(
        "bridge_missing",
        "The formula has no plain-language bridge",
        `${id}/${stage.id}/law`,
        bridge,
        QUALITY.bridgeMin,
        "chars",
        "Neither the law note nor the clue is long enough to say what the formula means.",
        `Fix: Add a law note of at least ${QUALITY.bridgeMin} characters that restates the formula in words.`,
      ));
    }
  }
  if (stages.length > 0 && controlled < 1) {
    found.push(problem(
      "controls_none",
      "No opening lets the reader move a parameter",
      id,
      controlled,
      1,
      "openings",
      "Every opening is watch-only.",
      "Fix: On a later opening, expose the one parameter that sets the law aside.",
    ));
  }
  return found;
}

function auditMetrics(specimen: AnySpecimen, state: unknown, params: Record<string, number>): QualityWarning[] {
  const found: QualityWarning[] = [];
  let readings: ReturnType<AnySpecimen["metrics"]> = [];
  try {
    readings = specimen.metrics(state, params);
  } catch (error) {
    found.push(problem("metric_unlabeled", "Metrics could not be read", specimen.id, 0, 1, "metrics", errorText(error), "Fix: metrics(state, params) must return a label and a display for every reading."));
    return found;
  }
  for (const reading of readings) {
    const label = reading.label?.trim() ?? "";
    const display = reading.display?.trim() ?? "";
    const camelId = /^[a-z][A-Za-z0-9]*$/.test(label) && /[A-Z]/.test(label);
    const bare = label.length < 3 || /^(value|metric|data|y|x)$/i.test(label) || camelId;
    if (bare || display.length === 0) {
      found.push(problem(
        "metric_unlabeled",
        "A metric has no readable label",
        `${specimen.id}/${reading.id}`,
        label.length,
        3,
        "chars",
        `The label is “${label}” and the display is “${display}”.`,
        `Fix: Name ${reading.id} in words (at least 3 characters) and print a display the reader can read.`,
      ));
    }
  }
  for (const spec of specimen.meta.params) {
    if (!spec.unit) continue;
    const present = readings.some((reading) => reading.display.includes(spec.unit!) || reading.label.includes(spec.unit!));
    if (!present) {
      found.push(problem(
        "metric_unit_missing",
        "A unit declared on a parameter never appears on the label",
        `${specimen.id}/${spec.id}`,
        0,
        1,
        "units",
        `${spec.label} is in ${spec.unit}, and no metric shows that unit.`,
        `Fix: Print ${spec.unit} on the metric that reports ${spec.label}, or name the unit in the metric label.`,
      ));
    }
  }
  return found;
}

function auditStage(specimen: AnySpecimen, stage: Stage, found: QualityWarning[]): StageReading {
  const params = mergeParams(specimen.defaults, stage.pin);
  const empty: StageReading = { stage: stage.id, marks: 0, vertices: 0, hero: 0, minContrast: 0, sweeps: [] };
  let state: unknown;
  let figure: ReturnType<AnySpecimen["compose"]>;
  try {
    state = specimen.simulate(params, specimen.seed);
    figure = specimen.compose(state, params, stage, arrivalTime(specimen, params, stage));
  } catch (error) {
    found.push(problem(
      "scene_unreadable",
      "This opening cannot be drawn",
      `${specimen.id}/${stage.id}`,
      0,
      1,
      "scenes",
      errorText(error),
      `Fix: simulate and compose must succeed at the pinned parameters of ${stage.id}.`,
    ));
    return empty;
  }
  const main = measureScene(figure.main);
  const size = frameSize(specimen.id, stage);
  auditScene(found, specimen.id, stage.id, "main", figure.main, main, size);
  if (figure.inset) {
    const inset = measureScene(figure.inset);
    auditScene(found, specimen.id, stage.id, "inset", figure.inset, inset, { width: Math.round(size.width * 0.31), height: Math.round(size.width * 0.31 * 10 / 16) });
  }
  const sweeps = auditSweeps(specimen, stage, params, found);
  return {
    stage: stage.id,
    marks: main.marks,
    vertices: main.vertices,
    hero: round(main.hero, 3),
    minContrast: round(main.minContrast, 2),
    sweeps,
  };
}

type SceneMeasure = {
  marks: number;
  vertices: number;
  hero: number;
  minContrast: number;
};

function auditScene(
  found: QualityWarning[],
  specimenId: string,
  stageId: string,
  which: string,
  scene: Scene,
  measure: SceneMeasure,
  size: { width: number; height: number },
): void {
  const scope = `${specimenId}/${stageId}/${which}`;
  if (measure.marks < QUALITY.marksMin) {
    found.push(problem(
      "scene_sparse",
      "The figure has too few marks",
      scope,
      measure.marks,
      QUALITY.marksMin,
      "marks",
      `This view draws ${measure.marks} marks.`,
      `Fix: Draw at least ${QUALITY.marksMin} marks, so the opening shows a phenomenon rather than an empty frame.`,
    ));
  }
  if (measure.marks > QUALITY.marksMax || measure.vertices > QUALITY.verticesMax) {
    const overMarks = measure.marks > QUALITY.marksMax;
    found.push(problem(
      "scene_dense",
      "The figure is packed past a reading",
      scope,
      overMarks ? measure.marks : measure.vertices,
      overMarks ? QUALITY.marksMax : QUALITY.verticesMax,
      overMarks ? "marks" : "vertices",
      `This view has ${measure.marks} marks and ${measure.vertices} vertices.`,
      `Fix: Keep marks at or under ${QUALITY.marksMax} and vertices at or under ${QUALITY.verticesMax}. Downsample a trail, or split the opening.`,
    ));
  }
  if (measure.marks > 0 && measure.hero < QUALITY.heroMin) {
    found.push(problem(
      "hero_small",
      "The phenomenon is small in its frame",
      scope,
      round(measure.hero, 3),
      QUALITY.heroMin,
      "fraction",
      `The marks span ${round(measure.hero * 100, 1)}% of the frame's longer side.`,
      `Fix: Crop the bounds so the marks fill at least ${QUALITY.heroMin * 100}% of the width or the height.`,
    ));
  }
  const stray = strayColors(scene);
  if (stray.worst > QUALITY.paletteDistance) {
    found.push(problem(
      "palette_banned",
      "A color is off the atlas palette",
      scope,
      round(stray.worst, 1),
      QUALITY.paletteDistance,
      "rgb",
      `${stray.hexes.slice(0, 4).join(", ")} sits ${round(stray.worst, 1)} RGB units off the paper, ink, oxide, verdant, gilt, prussian, and mist.`,
      "Fix: Use the atlas inks, or a mix of two of them. Do not introduce neon, purple mesh, or a second palette.",
    ));
  }
  const contrast = weakestContrast(scene);
  if (contrast && contrast.ratio < contrast.floor) {
    found.push(problem(
      "contrast_below_floor",
      "A mark is too faint against the sheet",
      scope,
      round(contrast.ratio, 2),
      contrast.floor,
      ":1",
      `${contrast.detail} measures ${round(contrast.ratio, 2)}:1.`,
      `Fix: Darken ${contrast.hex} or raise its opacity until it clears ${contrast.floor}:1 on ${ATLAS.sheet}. Phenomenon marks need ${QUALITY.contrastMark}:1. Quiet guides may use mist, a dash, or opacity under ${QUALITY.guideOpacity}, and still need ${QUALITY.contrastGuide}:1.`,
    ));
  }
  const hierarchy = which === "inset" ? { count: 0, ratio: 1, distinct: 0 } : strokeHierarchy(scene);
  if (hierarchy.count >= 3 && hierarchy.ratio < QUALITY.strokeRatioMin) {
    found.push(problem(
      "stroke_flat",
      "The strokes have no hierarchy",
      scope,
      round(hierarchy.ratio, 2),
      QUALITY.strokeRatioMin,
      "×",
      `${hierarchy.count} phenomenon strokes share one weight (thickest / thinnest = ${round(hierarchy.ratio, 2)}).`,
      `Fix: Make the hero stroke at least ${QUALITY.strokeRatioMin}× the thinnest phenomenon stroke. Guides may share one weight.`,
    ));
  }
  if (hierarchy.distinct > QUALITY.strokeWidthsMax) {
    found.push(problem(
      "stroke_noisy",
      "Too many stroke weights",
      scope,
      hierarchy.distinct,
      QUALITY.strokeWidthsMax,
      "widths",
      `The phenomenon uses ${hierarchy.distinct} stroke widths.`,
      `Fix: Keep at most ${QUALITY.strokeWidthsMax} phenomenon stroke widths: hairline, guide, and hero.`,
    ));
  }
  const overflow = markOverflow(scene, size.width, size.height, QUALITY.figurePad);
  if (overflow > QUALITY.clipPx) {
    found.push(problem(
      "mark_clipped",
      "A mark leaves the viewBox",
      scope,
      round(overflow, 1),
      QUALITY.clipPx,
      "px",
      `A mark extends ${round(overflow, 1)}px outside the ${size.width}×${size.height} view.`,
      "Fix: Widen the bounds or increase the margin so every mark stays inside the viewBox.",
    ));
  }
  auditLabels(found, scope, scene, size);
}

function auditLabels(
  found: QualityWarning[],
  scope: string,
  scene: Scene,
  size: { width: number; height: number },
): void {
  const labels = scene.labels ?? [];
  if (labels.length === 0) return;
  const boxes = labels.map((label) => labelBox(scene, label, size));
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    const box = boxes[i];
    if (!label || !box) continue;
    if (label.size < QUALITY.labelMinPx) {
      found.push(problem(
        "type_below_floor",
        "A figure label is below the type floor",
        `${scope}/${label.text}`,
        label.size,
        QUALITY.labelMinPx,
        "px",
        `“${label.text}” is ${label.size}px.`,
        `Fix: Set “${label.text}” to at least ${QUALITY.labelMinPx}px. Cut words before you shrink type.`,
      ));
    }
    const floor = label.size >= QUALITY.largeTypePx ? QUALITY.contrastLarge : QUALITY.contrastText;
    const ratio = contrastRatio(label.fill, ATLAS.sheet);
    if (ratio < floor) {
      found.push(problem(
        "contrast_below_floor",
        "A label is too faint",
        `${scope}/${label.text}`,
        round(ratio, 2),
        floor,
        ":1",
        `“${label.text}” at ${label.size}px is ${round(ratio, 2)}:1 on the sheet.`,
        `Fix: Ink “${label.text}” in ${ATLAS.ink} (or another atlas ink that clears ${floor}:1). Gilt is for a mark, not for small type.`,
      ));
    }
    const clip = labelOverflow(box, size.width, size.height, QUALITY.figurePad);
    if (clip > QUALITY.clipPx) {
      found.push(problem(
        "label_clipped",
        "A label leaves the margin",
        `${scope}/${label.text}`,
        round(clip, 1),
        QUALITY.clipPx,
        "px",
        `“${label.text}” crosses the ${QUALITY.figurePad}px margin by ${round(clip, 1)}px.`,
        `Fix: Move “${label.text}” inside the margin, or shorten it. Do not shrink it below ${QUALITY.labelMinPx}px.`,
      ));
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const left = labels[i];
      const right = labels[j];
      if (!a || !b || !left || !right) continue;
      const area = intersectionArea(a, b);
      if (area > QUALITY.labelOverlapPx2) {
        found.push(problem(
          "label_overlap",
          "Two labels occupy the same ink",
          `${scope}/${left.text}+${right.text}`,
          round(area, 1),
          QUALITY.labelOverlapPx2,
          "px^2",
          `“${left.text}” and “${right.text}” overlap by ${round(area, 1)}px².`,
          `Fix: Separate “${left.text}” and “${right.text}” until the overlap is at most ${QUALITY.labelOverlapPx2}px².`,
        ));
      }
    }
  }
}

function auditSweeps(specimen: AnySpecimen, stage: Stage, baseline: Record<string, number>, found: QualityWarning[]): SweepReading[] {
  const readings: SweepReading[] = [];
  let baseState: unknown;
  let baseFigure: ReturnType<AnySpecimen["compose"]>;
  let baseMetrics: ReturnType<AnySpecimen["metrics"]>;
  try {
    baseState = specimen.simulate(baseline, specimen.seed);
    baseFigure = specimen.compose(baseState, baseline, stage, arrivalTime(specimen, baseline, stage));
    baseMetrics = specimen.metrics(baseState, baseline);
  } catch {
    return readings;
  }
  const baseSig = signature(baseFigure.main, baseFigure.inset);
  for (const controlId of stage.controls) {
    const spec = specimen.meta.params.find((item) => item.id === controlId);
    if (!spec) continue;
    const samples = spec.choices ? spec.choices.map((choice) => choice.value) : [spec.min, spec.max];
    let best = 0;
    for (const value of samples) {
      if (Math.abs(value - (baseline[controlId] ?? 0)) <= Math.max(spec.step * 0.49, 1e-9)) continue;
      const params = { ...baseline, [controlId]: value };
      try {
        const state = specimen.simulate(params, specimen.seed);
        const figure = specimen.compose(state, params, stage, arrivalTime(specimen, params, stage));
        const metrics = specimen.metrics(state, params);
        best = Math.max(best, effectDelta(baseSig, signature(figure.main, figure.inset), baseMetrics, metrics, controlId));
      } catch {
        best = Math.max(best, 1);
      }
    }
    readings.push({ control: controlId, delta: round(best, 4) });
    if (best < QUALITY.sweepMin) {
      found.push(problem(
        "sweep_inert",
        "A control barely moves the plate",
        `${specimen.id}/${stage.id}/${controlId}`,
        round(best, 4),
        QUALITY.sweepMin,
        "fraction",
        `Sweeping ${spec.label} changes the figure and the metrics by ${round(best, 4)}, under ${QUALITY.sweepMin}.`,
        `Fix: Tie ${controlId} to a mark or a watched metric that moves by at least ${QUALITY.sweepMin} across its range, or remove it from ${stage.id}.`,
      ));
    }
  }
  return readings;
}

type Box = { x: number; y: number; w: number; h: number };
type Sig = { n: number; sumSq: number; hist: number[]; paint: number };

function signature(main: Scene, inset?: Scene): Sig {
  const sig: Sig = { n: 0, sumSq: 0, hist: new Array(24).fill(0), paint: 0 };
  for (const scene of inset ? [main, inset] : [main]) addScene(sig, scene);
  return sig;
}

function addScene(sig: Sig, scene: Scene): void {
  const add = (x: number, y: number, color: string | undefined, opacity = 1) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    sig.n += 1;
    sig.sumSq += x * x + y * y;
    const bin = Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * sig.hist.length) % sig.hist.length;
    sig.hist[bin] = (sig.hist[bin] ?? 0) + 1;
    if (color && color !== "none") {
      const rgb = parseHex(color);
      sig.paint += (rgb[0] + rgb[1] + rgb[2]) * opacity;
    }
  };
  for (const item of scene.items) {
    if (item.op === "dots") {
      for (const dot of item.points) add(dot.x, dot.y, dot.fill, dot.opacity ?? 1);
    } else if (item.op === "polyline") {
      for (const [x, y] of item.points) add(x, y, item.stroke, item.opacity ?? 1);
    } else if (item.op === "polygon") {
      for (const [x, y] of item.points) add(x, y, item.stroke ?? item.fill, item.opacity ?? 1);
    } else if (item.op === "line" || item.op === "arrow") {
      add(item.x1, item.y1, item.stroke, item.opacity ?? 1);
      add(item.x2, item.y2, item.stroke, item.opacity ?? 1);
    } else if (item.op === "circle") {
      add(item.x, item.y, item.fill ?? item.stroke, item.opacity ?? 1);
    }
  }
}

function effectDelta(
  before: Sig,
  after: Sig,
  beforeMetrics: ReturnType<AnySpecimen["metrics"]>,
  afterMetrics: ReturnType<AnySpecimen["metrics"]>,
  controlId: string,
): number {
  const nDelta = Math.abs(before.n - after.n) / Math.max(1, before.n, after.n);
  const mDelta = Math.abs(before.sumSq - after.sumSq) / Math.max(1e-9, before.sumSq, after.sumSq);
  let l1 = 0;
  for (let i = 0; i < before.hist.length; i++) l1 += Math.abs((before.hist[i] ?? 0) - (after.hist[i] ?? 0));
  const hDelta = l1 / Math.max(1, before.n, after.n);
  const pDelta = Math.abs(before.paint - after.paint) / Math.max(1, before.paint, after.paint);
  let metric = 0;
  const ids = new Set([...beforeMetrics.map((item) => item.id), ...afterMetrics.map((item) => item.id)]);
  for (const id of ids) {
    if (id === controlId) continue;
    const av = beforeMetrics.find((item) => item.id === id)?.value ?? 0;
    const bv = afterMetrics.find((item) => item.id === id)?.value ?? 0;
    if (!Number.isFinite(av) || !Number.isFinite(bv)) {
      metric = Math.max(metric, 1);
      continue;
    }
    const scale = Math.max(1e-6, Math.abs(av), Math.abs(bv));
    metric = Math.max(metric, Math.abs(av - bv) / scale);
  }
  return Math.max(nDelta, mDelta, hDelta, pDelta, metric);
}

function measureScene(scene: Scene): SceneMeasure {
  const pts: Array<[number, number]> = [];
  let marks = 0;
  let vertices = 0;
  for (const item of scene.items) {
    if (item.op === "dots") {
      marks += item.points.length;
      vertices += item.points.length;
      for (const dot of item.points) pts.push([dot.x - dot.r, dot.y - dot.r], [dot.x + dot.r, dot.y + dot.r]);
    } else if (item.op === "polyline" || item.op === "polygon") {
      marks += 1;
      vertices += item.points.length;
      pts.push(...item.points);
    } else if (item.op === "line" || item.op === "arrow") {
      marks += 1;
      vertices += 2;
      pts.push([item.x1, item.y1], [item.x2, item.y2]);
    } else if (item.op === "circle") {
      marks += 1;
      vertices += 1;
      pts.push([item.x - item.r, item.y - item.r], [item.x + item.r, item.y + item.r]);
    }
  }
  let hero = 0;
  if (pts.length > 0) {
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;
    for (const [x, y] of pts) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      xMin = Math.min(xMin, x);
      xMax = Math.max(xMax, x);
      yMin = Math.min(yMin, y);
      yMax = Math.max(yMax, y);
    }
    const bw = Math.max(scene.bounds.xMax - scene.bounds.xMin, 1e-9);
    const bh = Math.max(scene.bounds.yMax - scene.bounds.yMin, 1e-9);
    hero = Math.max((xMax - xMin) / bw, (yMax - yMin) / bh);
  }
  const contrast = weakestContrast(scene);
  return { marks, vertices, hero, minContrast: contrast?.ratio ?? 0 };
}

function weakestContrast(scene: Scene): { ratio: number; floor: number; hex: string; detail: string } | null {
  let weakest: { ratio: number; floor: number; hex: string; detail: string } | null = null;
  const consider = (hex: string | undefined, opacity: number | undefined, guide: boolean) => {
    if (!hex || hex === "none" || isGround(hex)) return;
    const ratio = contrastRatio(hex, ATLAS.sheet, opacity ?? 1);
    const floor = guide ? QUALITY.contrastGuide : QUALITY.contrastMark;
    if (!weakest || ratio / floor < weakest.ratio / weakest.floor) {
      const role = guide ? "guide" : "mark";
      weakest = { ratio, floor, hex, detail: `${role} ${hex} at opacity ${opacity ?? 1}` };
    }
  };
  for (const item of scene.items) {
    if (item.op === "dots") {
      const seen = new Set<string>();
      for (const dot of item.points) {
        const key = `${dot.fill}/${dot.opacity ?? 1}`;
        if (seen.has(key)) continue;
        seen.add(key);
        consider(dot.fill, dot.opacity, false);
      }
    } else if (item.op === "polyline" || item.op === "line" || item.op === "arrow") {
      consider(item.stroke, item.opacity, isGuide(item.stroke, item.opacity, "dash" in item ? item.dash : undefined));
    } else if (item.op === "circle") {
      consider(item.fill, item.opacity, false);
      if (item.stroke) consider(item.stroke, item.opacity, isGuide(item.stroke, item.opacity, undefined));
    } else if (item.op === "polygon") {
      consider(item.fill, item.opacity, false);
      if (item.stroke) consider(item.stroke, item.opacity, isGuide(item.stroke, item.opacity, undefined));
    }
  }
  return weakest;
}

function strayColors(scene: Scene): { worst: number; hexes: string[] } {
  const hexes: string[] = [];
  let worst = 0;
  const seen = new Set<string>();
  const consider = (hex: string | undefined) => {
    if (!hex || hex === "none" || seen.has(hex)) return;
    seen.add(hex);
    const distance = distanceToPalette(hex);
    if (distance > QUALITY.paletteDistance) {
      hexes.push(hex);
      worst = Math.max(worst, distance);
    }
  };
  for (const item of scene.items) {
    if (item.op === "dots") for (const dot of item.points) consider(dot.fill);
    else if (item.op === "circle" || item.op === "polygon") {
      consider(item.fill);
      consider(item.stroke);
    } else consider(item.stroke);
  }
  for (const label of scene.labels ?? []) consider(label.fill);
  return { worst, hexes };
}

function strokeHierarchy(scene: Scene): { count: number; ratio: number; distinct: number } {
  const widths: number[] = [];
  for (const item of scene.items) {
    if (item.op === "dots" || item.op === "circle") continue;
    if (item.op === "polygon" && !item.stroke) continue;
    const stroke = "stroke" in item ? item.stroke : undefined;
    const opacity = "opacity" in item ? item.opacity : undefined;
    const dash = "dash" in item ? item.dash : undefined;
    const width = "width" in item ? item.width : undefined;
    if (!stroke || width === undefined) continue;
    if (isGuide(stroke, opacity, dash)) continue;
    widths.push(width);
  }
  if (widths.length === 0) return { count: 0, ratio: 1, distinct: 0 };
  const min = Math.min(...widths);
  const max = Math.max(...widths);
  const distinct = new Set(widths.map((width) => width.toFixed(1))).size;
  return { count: widths.length, ratio: max / Math.max(min, 1e-6), distinct };
}

function isGuide(hex: string | undefined, opacity: number | undefined, dash: number[] | undefined): boolean {
  if ((opacity ?? 1) < QUALITY.guideOpacity) return true;
  if (dash && dash.length > 0) return true;
  if (hex && distanceToColor(hex, ATLAS.mist) <= QUALITY.paletteDistance) return true;
  return false;
}

function isGround(hex: string): boolean {
  return distanceToColor(hex, ATLAS.sheet) <= QUALITY.paletteDistance || distanceToColor(hex, ATLAS.paper) <= QUALITY.paletteDistance;
}

function markOverflow(scene: Scene, width: number, height: number, pad: number): number {
  const fit = fitWorld(scene.bounds, width, height, pad);
  const sx = (x: number) => fit.ox + (x - scene.bounds.xMin) * fit.scale;
  const sy = (y: number) => fit.oy + (scene.bounds.yMax - y) * fit.scale;
  let overflow = 0;
  const hit = (x: number, y: number, r = 0) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const px = sx(x);
    const py = sy(y);
    const pr = Math.max(0, r) * fit.scale;
    overflow = Math.max(overflow, pr - px, px + pr - width, pr - py, py + pr - height);
  };
  for (const item of scene.items) {
    if (item.op === "dots") for (const dot of item.points) hit(dot.x, dot.y, dot.r);
    else if (item.op === "polyline" || item.op === "polygon") for (const [x, y] of item.points) hit(x, y);
    else if (item.op === "line" || item.op === "arrow") {
      hit(item.x1, item.y1);
      hit(item.x2, item.y2);
    } else if (item.op === "circle") hit(item.x, item.y, item.r);
  }
  return overflow;
}

function labelBox(scene: Scene, label: SceneLabel, size: { width: number; height: number }): Box {
  const fit = fitWorld(scene.bounds, size.width, size.height, QUALITY.figurePad);
  const px = fit.ox + (label.x - scene.bounds.xMin) * fit.scale;
  const py = fit.oy + (scene.bounds.yMax - label.y) * fit.scale;
  const w = Math.max(label.size * 0.4, label.text.length * label.size * QUALITY.charEm);
  const h = label.size;
  let x = px;
  if (label.anchor === "middle") x -= w / 2;
  if (label.anchor === "end") x -= w;
  return { x, y: py - h * 0.8, w, h };
}

function labelOverflow(box: Box, width: number, height: number, pad: number): number {
  return Math.max(0, pad - box.x, box.x + box.w - (width - pad), pad - box.y, box.y + box.h - (height - pad), -box.x, box.x + box.w - width, -box.y, box.y + box.h - height);
}

function intersectionArea(a: Box, b: Box): number {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return w * h;
}

export function frameSize(specimenId: string, stage: { figure?: { view?: string } }): { width: number; height: number } {
  const width = QUALITY.figureWidth;
  if (stage.figure?.view === "pair") return { width, height: Math.round((width * 9.2) / 16) };
  if (stage.figure?.view === "wide" || specimenId === "fourier") return { width, height: Math.round((width * 10.5) / 16) };
  return { width, height: width };
}

function arrivalTime(specimen: AnySpecimen, params: Record<string, number>, stage: Stage): number {
  const base = specimen.timebase(params, stage);
  if (!base) return 0;
  if (stage.playback === "growth" || stage.playback === "terms") return base.max;
  if (stage.figure?.view === "pair") return base.max * 0.27;
  return base.max * 0.12;
}

function departs(specimen: AnySpecimen, params: Record<string, number>): boolean {
  return Object.entries(params).some(([key, value]) => {
    const spec = specimen.meta.params.find((item) => item.id === key);
    const tol = Math.max((spec?.step ?? 0) * 0.49, 1e-8);
    return Math.abs(value - (specimen.defaults[key] ?? 0)) > tol;
  });
}

function bannedCopy(text: string): string | null {
  const lower = text.toLowerCase();
  return BANNED_COPY.find((phrase) => lower.includes(phrase)) ?? null;
}

type CssRule = { selector: string; body: string; narrow: boolean };

const TYPE_ROLES: Array<{ target: string; role: string; desktop: number; narrow?: number }> = [
  { target: ".specimen-title", role: "plate title", desktop: 34, narrow: 28 },
  { target: ".index-title", role: "index title", desktop: 40, narrow: 28 },
  { target: ".stage-title", role: "stage title", desktop: 24, narrow: 22 },
  { target: ".expr", role: "formula", desktop: 18 },
  { target: ".prompt", role: "prompt", desktop: 16 },
  { target: ".prose", role: "prose", desktop: 15 },
  { target: ".card-body p", role: "index card", desktop: 14 },
  { target: ".metric-value", role: "metric value", desktop: 13 },
  { target: ".caption", role: "caption", desktop: 13 },
  { target: ".hint", role: "hint", desktop: 12 },
  { target: ".seal", role: "seal", desktop: 12 },
  { target: ".inset-label", role: "inset label", desktop: 12 },
  { target: ".metric-label", role: "metric label", desktop: 11 },
  { target: ".colophon", role: "colophon", desktop: 11 },
  { target: ".colophon strong", role: "column label", desktop: 10 },
];

function auditTypeScale(rules: CssRule[]): QualityWarning[] {
  const found: QualityWarning[] = [];
  for (const role of TYPE_ROLES) {
    for (const narrow of [false, true]) {
      const floor = narrow ? (role.narrow ?? role.desktop) : role.desktop;
      const size = winningFontSize(rules, role.target, narrow);
      const where = `${role.role}/${narrow ? "360" : "desktop"}`;
      if (size === null) {
        if (!narrow || role.narrow !== undefined) {
          found.push(problem("type_below_floor", "A type role is missing", where, 0, floor, "px", `${role.target} has no font-size.`, `Fix: Set ${role.target} to at least ${floor}px.`));
        }
        continue;
      }
      if (size < floor) {
        found.push(problem(
          "type_below_floor",
          "Type is below its floor",
          where,
          size,
          floor,
          "px",
          `${role.target} is ${size}px on the ${narrow ? "360px column" : "desktop spread"}.`,
          `Fix: Raise ${role.target} to at least ${floor}px. Cut words before you shrink type.`,
        ));
      }
    }
  }
  return found;
}

function auditAbsoluteType(rules: CssRule[]): QualityWarning[] {
  const found: QualityWarning[] = [];
  for (const rule of rules) {
    for (const size of fontSizes(rule.body)) {
      if (size >= QUALITY.typeAbsoluteMinPx) continue;
      found.push(problem(
        "type_below_floor",
        "Type is below the absolute floor",
        rule.selector.slice(0, 80),
        size,
        QUALITY.typeAbsoluteMinPx,
        "px",
        `${rule.selector.trim()} sets ${size}px.`,
        `Fix: Raise that font-size to at least ${QUALITY.typeAbsoluteMinPx}px.`,
      ));
    }
  }
  return found;
}

function auditPaletteLock(css: string): QualityWarning[] {
  const found: QualityWarning[] = [];
  const root = rootDeclarations(css);
  const expected: Record<string, string> = {
    "--paper": ATLAS.paper,
    "--paper-2": ATLAS.paper2,
    "--sheet": ATLAS.sheet,
    "--ink": ATLAS.ink,
    "--ink-soft": ATLAS.inkSoft,
    "--rule": ATLAS.rule,
    "--oxide": ATLAS.oxide,
    "--verdant": ATLAS.verdant,
    "--gilt": ATLAS.gilt,
    "--prussian": ATLAS.prussian,
  };
  for (const [name, hex] of Object.entries(expected)) {
    const actual = root[name];
    if (!actual) {
      found.push(problem("palette_drift", "An atlas color is missing", name, 0, 1, "colors", `${name} is not defined on :root.`, `Fix: Set ${name}: ${hex}.`));
      continue;
    }
    const distance = distanceToColor(actual, hex);
    if (distance > 0) {
      found.push(problem(
        "palette_drift",
        "An atlas color moved",
        name,
        round(distance, 1),
        0,
        "rgb",
        `${name} is ${actual}; the spec is ${hex}.`,
        `Fix: Set ${name} back to ${hex}.`,
      ));
    }
  }
  const pairs: Array<[string, string, number, string]> = [
    ["--ink", "--paper", QUALITY.contrastText, "body ink on paper"],
    ["--ink-soft", "--paper", QUALITY.contrastText, "secondary ink on paper"],
    ["--oxide", "--paper", QUALITY.contrastText, "question ink on paper"],
    ["--verdant", "--paper", QUALITY.contrastText, "verified seal on paper"],
    ["--prussian", "--paper", QUALITY.contrastText, "figure ink on paper"],
    ["--ink", "--sheet", QUALITY.contrastText, "ink on the sheet"],
    ["--ink-soft", "--sheet", QUALITY.contrastText, "secondary ink on the sheet"],
    ["--gilt", "--sheet", QUALITY.contrastMark, "gilt mark on the sheet"],
    ["--rule", "--paper", 1.3, "hairline rule on paper"],
  ];
  for (const [fgName, bgName, floor, label] of pairs) {
    const fg = root[fgName];
    const bg = root[bgName];
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    if (ratio < floor) {
      found.push(problem(
        "contrast_below_floor",
        "Two atlas colors are too close",
        `${fgName} on ${bgName}`,
        round(ratio, 2),
        floor,
        ":1",
        `${label} measures ${round(ratio, 2)}:1.`,
        `Fix: Restore ${fgName} and ${bgName} until ${label} clears ${floor}:1.`,
      ));
    }
  }
  for (const name of ["--paper", "--sheet"]) {
    const hex = root[name];
    if (!hex) continue;
    const luminance = relativeLuminance(parseHex(hex));
    if (luminance < QUALITY.groundLuminanceMin) {
      found.push(problem(
        "ground_dark",
        "The ground is a dark void",
        name,
        round(luminance, 3),
        QUALITY.groundLuminanceMin,
        "luminance",
        `${name} has luminance ${round(luminance, 3)}.`,
        `Fix: Keep ${name} a paper ground at luminance ${QUALITY.groundLuminanceMin} or higher. The atlas is not a dark dashboard.`,
      ));
    }
  }
  return found;
}

function auditFaces(css: string): QualityWarning[] {
  const found: QualityWarning[] = [];
  const root = rootDeclarations(css);
  const faces: Record<string, string> = {
    "--serif": "Palatino",
    "--sans": "Liberation Sans",
    "--mono": "Liberation Mono",
  };
  for (const [name, expected] of Object.entries(faces)) {
    const value = root[name];
    if (!value) {
      found.push(problem("type_face", "A type family is missing", name, 0, 1, "faces", `${name} is not defined.`, `Fix: Set ${name} so its first family is ${expected}.`));
      continue;
    }
    const first = firstFamily(value);
    if (first.toLowerCase() !== expected.toLowerCase()) {
      found.push(problem(
        "type_face",
        "The primary type face is a generated default",
        name,
        0,
        1,
        "faces",
        `${name} starts with ${first}.`,
        `Fix: Put ${expected} first on ${name}. Inter, Space Grotesk, Instrument Serif, Geist, and JetBrains Mono are not the atlas face.`,
      ));
    }
  }
  return found;
}

function auditEffects(rules: CssRule[]): QualityWarning[] {
  const found: QualityWarning[] = [];
  for (const rule of rules) {
    const shadow = declaration(rule.body, "box-shadow");
    if (shadow && shadow !== "none" && !shadow.includes("inset")) {
      const allowed = rule.selector.split(",").every((part) => {
        const simple = part.trim();
        return simple === ".spread" || simple === ".index-sheet";
      });
      if (!allowed) {
        found.push(problem(
          "shadow_unmotivated",
          "A drop shadow is not the sheet lift",
          rule.selector.slice(0, 80),
          1,
          0,
          "shadows",
          `${rule.selector.trim()} sets a drop shadow.`,
          "Fix: Remove the drop shadow. The only outer shadow is the lift under .spread and .index-sheet.",
        ));
      }
    }
    const background = `${declaration(rule.body, "background") ?? ""} ${declaration(rule.body, "background-image") ?? ""}`;
    if (/gradient\s*\(/i.test(background)) {
      const onBody = rule.selector.split(",").every((part) => part.trim() === "body");
      const radialOnly = /radial-gradient/i.test(background) && !/linear-gradient|conic-gradient|mesh/i.test(background);
      if (!onBody || !radialOnly) {
        found.push(problem(
          "gradient_unmotivated",
          "A gradient is not the paper wash",
          rule.selector.slice(0, 80),
          1,
          0,
          "gradients",
          `${rule.selector.trim()} paints a gradient.`,
          "Fix: Remove the gradient. The only wash is one radial paper light on body.",
        ));
      }
    }
    const filter = declaration(rule.body, "filter");
    if (filter && /blur|drop-shadow/i.test(filter)) {
      found.push(problem(
        "effect_unmotivated",
        "A blur or drop-shadow filter is decoration",
        rule.selector.slice(0, 80),
        1,
        0,
        "filters",
        `${rule.selector.trim()} sets filter: ${filter}.`,
        "Fix: Remove the filter. Marks are ink on paper, not glow.",
      ));
    }
  }
  return found;
}

function auditWhitespace(rules: CssRule[]): QualityWarning[] {
  const found: QualityWarning[] = [];
  const budgets: Array<{ target: string; narrow: boolean; kind: "padding" | "gap"; minX: number; minY: number }> = [
    { target: ".spread", narrow: false, kind: "padding", minX: 28, minY: 20 },
    { target: ".spread", narrow: true, kind: "padding", minX: 16, minY: 16 },
    { target: ".index-sheet", narrow: false, kind: "padding", minX: 28, minY: 20 },
    { target: ".index-sheet", narrow: true, kind: "padding", minX: 16, minY: 16 },
    { target: ".grid", narrow: false, kind: "gap", minX: 24, minY: 24 },
    { target: ".plates", narrow: false, kind: "gap", minX: 20, minY: 20 },
  ];
  for (const budget of budgets) {
    const value = winningDeclaration(rules, budget.target, budget.narrow, budget.kind === "padding" ? "padding" : "gap");
    const where = `${budget.target}/${budget.narrow ? "360" : "desktop"}/${budget.kind}`;
    if (!value) {
      found.push(problem("whitespace_budget", "A margin budget is missing", where, 0, budget.minX, "px", `${budget.target} has no ${budget.kind}.`, `Fix: Set ${budget.kind} on ${budget.target} to at least ${budget.minX}px.`));
      continue;
    }
    const parsed = pxList(value);
    if (!parsed) continue;
    const box = expandBox(parsed);
    const x = Math.min(box.right, box.left);
    const y = Math.min(box.top, box.bottom);
    if (budget.kind === "gap") {
      if (parsed[0]! < budget.minX) {
        found.push(problem("whitespace_budget", "The column gap is tight", where, parsed[0]!, budget.minX, "px", `${budget.target} gap is ${parsed[0]}px.`, `Fix: Set the gap to at least ${budget.minX}px.`));
      }
      continue;
    }
    if (x < budget.minX || y < budget.minY) {
      found.push(problem(
        "whitespace_budget",
        "The page margin is tight",
        where,
        Math.min(x, y),
        Math.min(budget.minX, budget.minY),
        "px",
        `${budget.target} padding is ${value}.`,
        `Fix: Keep horizontal padding at least ${budget.minX}px and vertical padding at least ${budget.minY}px.`,
      ));
    }
  }
  return found;
}

function parseRules(css: string, narrow = false): CssRule[] {
  const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: CssRule[] = [];
  let i = 0;
  while (i < cleaned.length) {
    while (i < cleaned.length && /\s/.test(cleaned[i]!)) i += 1;
    const open = cleaned.indexOf("{", i);
    if (open < 0) break;
    const selector = cleaned.slice(i, open).trim();
    const close = matchingBrace(cleaned, open);
    const body = cleaned.slice(open + 1, close);
    if (selector.startsWith("@media")) {
      const isNarrow = /max-width/i.test(selector);
      rules.push(...parseRules(body, narrow || isNarrow));
    } else if (selector && !selector.startsWith("@")) {
      rules.push({ selector, body, narrow });
    }
    i = close + 1;
  }
  return rules;
}

function matchingBrace(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth += 1;
    else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return text.length;
}

function winningFontSize(rules: CssRule[], target: string, narrow: boolean): number | null {
  let size: number | null = null;
  for (const rule of rules) {
    if (rule.narrow && !narrow) continue;
    if (!ruleHits(rule.selector, target)) continue;
    const sizes = fontSizes(rule.body);
    if (sizes.length > 0) size = sizes[sizes.length - 1] ?? size;
  }
  return size;
}

function winningDeclaration(rules: CssRule[], target: string, narrow: boolean, property: string): string | null {
  let value: string | null = null;
  for (const rule of rules) {
    if (rule.narrow && !narrow) continue;
    if (!ruleHits(rule.selector, target)) continue;
    const next = declaration(rule.body, property);
    if (next) value = next;
  }
  return value;
}

function ruleHits(selector: string, target: string): boolean {
  return selector.split(",").some((part) => {
    const simple = part.trim().replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, "").trim();
    return simple === target || simple.endsWith(` ${target}`);
  });
}

function fontSizes(body: string): number[] {
  const sizes: number[] = [];
  for (const match of body.matchAll(/font-size\s*:\s*([0-9.]+)px/gi)) {
    sizes.push(Number(match[1]));
  }
  return sizes;
}

function declaration(body: string, property: string): string | null {
  const match = new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, "i").exec(`;${body}`);
  return match?.[1]?.trim() ?? null;
}

function rootDeclarations(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  const match = /:root\s*\{([^}]+)\}/.exec(css);
  if (!match?.[1]) return out;
  for (const line of match[1].split(";")) {
    const parts = line.split(":");
    const name = parts.shift()?.trim();
    const value = parts.join(":").trim();
    if (name?.startsWith("--") && value) out[name] = value;
  }
  return out;
}

function firstFamily(stack: string): string {
  const first = stack.split(",")[0]?.trim() ?? "";
  return first.replace(/^["']|["']$/g, "");
}

function pxList(value: string): number[] | null {
  const parts = value.trim().split(/\s+/);
  const nums = parts.map((part) => {
    const match = /^(-?\d+(?:\.\d+)?)px$/.exec(part);
    return match ? Number(match[1]) : NaN;
  });
  if (nums.some((num) => !Number.isFinite(num))) return null;
  return nums;
}

function expandBox(values: number[]): { top: number; right: number; bottom: number; left: number } {
  const [a, b, c, d] = values;
  if (values.length === 1) return { top: a!, right: a!, bottom: a!, left: a! };
  if (values.length === 2) return { top: a!, right: b!, bottom: a!, left: b! };
  if (values.length === 3) return { top: a!, right: b!, bottom: c!, left: b! };
  return { top: a!, right: b ?? a!, bottom: c ?? a!, left: d ?? b ?? a! };
}

function distanceToPalette(hex: string): number {
  const color = parseHex(hex);
  let best = Infinity;
  const named = FIGURE_COLORS.map((item) => parseHex(item));
  for (const a of named) {
    best = Math.min(best, rgbDistance(color, a));
    for (const b of named) best = Math.min(best, distanceToSegment(color, a, b));
  }
  return best;
}

function distanceToColor(hex: string, other: string): number {
  return rgbDistance(parseHex(hex), parseHex(other));
}

function distanceToSegment(point: RGB, a: RGB, b: RGB): number {
  const ab: RGB = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ap: RGB = [point[0] - a[0], point[1] - a[1], point[2] - a[2]];
  const ab2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  if (ab2 < 1e-6) return rgbDistance(point, a);
  const t = Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / ab2));
  const proj: RGB = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return rgbDistance(point, proj);
}

function rgbDistance(a: RGB, b: RGB): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function parseHex(hex: string): RGB {
  let value = hex.trim().replace("#", "");
  if (value.length === 3) value = value.split("").map((channel) => channel + channel).join("");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: RGB): number {
  const linear = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function problem(
  id: string,
  title: string,
  scope: string,
  measured: number,
  threshold: number,
  unit: string,
  detail: string,
  fix: string,
): QualityWarning {
  return {
    id,
    severity: "warn",
    title,
    scope,
    measured,
    threshold,
    unit,
    detail,
    fix: fix.startsWith("Fix:") ? fix : `Fix: ${fix}`,
  };
}

function sortWarnings(warnings: QualityWarning[]): QualityWarning[] {
  return [...warnings].sort((a, b) => a.id.localeCompare(b.id) || a.scope.localeCompare(b.scope));
}

function round(value: number, digits: number): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
