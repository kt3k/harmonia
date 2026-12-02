import fs from "node:fs";
import path from "node:path";
import { specimens } from "../specimens/registry.js";
import { runAllChecks } from "./check.js";
import { auditSpecimen, frameSize, QUALITY, readAtlasCss, type StageReading } from "./quality.js";
import { sceneToSvg } from "./scene.js";
import type { AnySpecimen, Stage } from "../specimens/types.js";
import { mergeParams } from "../specimens/types.js";

export type ReviewOutput = {
  outDir: string;
  files: string[];
  ok: boolean;
  qualityOk: boolean;
  warnings: number;
};

export function writeReview(outDir: string, list: AnySpecimen[] = specimens): ReviewOutput {
  const report = runAllChecks(list);
  const surveys = list.map((specimen) => ({ specimen, survey: auditSpecimen(specimen) }));
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, "index.html");
  const jsonPath = path.join(outDir, "measurements.json");
  const css = readAtlasCss();
  fs.writeFileSync(htmlPath, renderSheets(css, surveys, report.qualityOk, report.ok));
  fs.writeFileSync(
    jsonPath,
    `${JSON.stringify(
      {
        ok: report.ok,
        qualityOk: report.qualityOk,
        warnings: report.results.flatMap((result) => result.warnings).length + report.design.warnings.length,
        design: report.design.warnings,
        specimens: surveys.map(({ specimen, survey }) => ({
          id: specimen.id,
          plate: specimen.meta.plate,
          warnings: survey.warnings,
          waived: survey.waived,
          stages: survey.stages,
        })),
      },
      null,
      2,
    )}\n`,
  );
  const warnings = report.results.reduce((sum, result) => sum + result.warnings.length, 0) + report.design.warnings.length;
  return { outDir, files: [htmlPath, jsonPath], ok: report.ok, qualityOk: report.qualityOk, warnings };
}

function renderSheets(
  css: string,
  surveys: Array<{ specimen: AnySpecimen; survey: { stages: StageReading[]; warnings: { id: string }[] } }>,
  qualityOk: boolean,
  lawOk: boolean,
): string {
  const blocks = surveys.map(({ specimen, survey }) => renderSpecimen(specimen, survey.stages)).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harmonia review sheets</title>
<style>
${css}
.review-note { max-width: 1140px; margin: 24px auto; padding: 0 32px; }
.review-note h1 { font-size: 32px; font-weight: 560; margin: 0 0 8px; }
.narrow { width: 360px; max-width: 360px; }
.narrow .spread, .narrow .index-sheet { padding: 22px 18px 16px; }
.narrow .grid { display: block; }
.narrow .specimen-title, .narrow .index-title { font-size: 28px; }
.narrow .stage-title { font-size: 22px; }
.review-figure svg { display: block; width: 100%; height: auto; background: #f7f3ea; }
.measure { font-family: var(--mono); font-size: 12px; }
</style>
</head>
<body>
<div class="review-note">
  <p class="brand">Harmonia</p>
  <h1>Review sheets</h1>
  <p>Law checks ${lawOk ? "passed" : "failed"}. Quality warnings ${qualityOk ? "are clear" : "are open"}. Do not score a plate out of 10. Trust a measurement over the eye when they disagree. The narrow column is 360px wide and uses the narrow type sizes.</p>
</div>
${blocks}
<div class="review-note">
  <h2>Index</h2>
  <p>The index sheet, then the same sheet in a 360px column.</p>
</div>
${renderIndex(surveys.map(({ specimen }) => specimen), false)}
<div class="narrow">
${renderIndex(surveys.map(({ specimen }) => specimen), true)}
</div>
</body>
</html>
`;
}

function renderSpecimen(specimen: AnySpecimen, stages: StageReading[]): string {
  const openings = specimen.meta.stages
    .map((stage) => {
      const reading = stages.find((item) => item.stage === stage.id);
      const desktop = renderOpening(specimen, stage, reading, false);
      const narrow = renderOpening(specimen, stage, reading, true);
      return `${desktop}\n<div class="narrow">${narrow}</div>`;
    })
    .join("\n");
  const trial = renderTrial(specimen);
  return `${openings}\n${trial}`;
}

function renderOpening(specimen: AnySpecimen, stage: Stage, reading: StageReading | undefined, narrow: boolean): string {
  const params = mergeParams(specimen.defaults, stage.pin);
  const figure = draw(specimen, params, stage);
  const measure = reading
    ? `marks ${reading.marks} · hero ${reading.hero} · weakest contrast ${reading.minContrast}:1`
    : "";
  return `<article class="spread" data-specimen="${escapeAttr(specimen.id)}" data-stage="${escapeAttr(stage.id)}" data-viewport="${narrow ? "360" : "desktop"}">
    <p class="plate-no">Plate ${escapeText(specimen.meta.plate)} · ${narrow ? "360px" : "desktop"}</p>
    <h2 class="specimen-title">${escapeText(specimen.meta.title)}</h2>
    <p class="kicker">${escapeText(stage.kicker)}</p>
    <h3 class="stage-title">${escapeText(stage.title)}</h3>
    <div class="grid">
      <div class="review-figure">${figure}</div>
      <div>
        <p class="prompt">${escapeText(stage.prompt)}</p>
        <p class="prose">${escapeText(stage.prose)}</p>
        <p class="caption">${escapeText(stage.caption)}</p>
        <p class="measure">${escapeText(measure)}</p>
      </div>
    </div>
  </article>`;
}

function renderTrial(specimen: AnySpecimen): string {
  const preset = specimen.meta.presets.find((item) =>
    Object.entries(item.params).some(([key, value]) => Math.abs(value - (specimen.defaults[key] ?? 0)) > 1e-8),
  );
  const stage = specimen.meta.stages[specimen.meta.previewStage] ?? specimen.meta.stages[0];
  if (!preset || !stage) return "";
  const params = mergeParams(specimen.defaults, preset.params);
  const figure = draw(specimen, params, stage);
  return `<article class="spread" data-trial="${escapeAttr(specimen.id)}">
    <p class="plate-no">Plate ${escapeText(specimen.meta.plate)} · trial variant</p>
    <h2 class="specimen-title">${escapeText(preset.label)}</h2>
    <p class="prose">${escapeText(preset.blurb)} The seal on the live plate would read “trial variant.”</p>
    <div class="review-figure">${figure}</div>
  </article>
  <div class="narrow">${`<article class="spread">
    <p class="plate-no">Plate ${escapeText(specimen.meta.plate)} · trial variant · 360px</p>
    <h2 class="specimen-title">${escapeText(preset.label)}</h2>
    <p class="prose">${escapeText(preset.blurb)}</p>
    <div class="review-figure">${figure}</div>
  </article>`}</div>`;
}

function renderIndex(list: AnySpecimen[], narrow: boolean): string {
  const cards = list
    .map((specimen) => {
      const stage = specimen.meta.stages[specimen.meta.previewStage] ?? specimen.meta.stages[0];
      if (!stage) return "";
      const figure = draw(specimen, specimen.defaults, stage);
      return `<li><div class="card-body"><p class="plate-no">Plate ${escapeText(specimen.meta.plate)}</p><h2>${escapeText(specimen.meta.title)}</h2><p>${escapeText(specimen.meta.summary)}</p></div><div class="review-figure">${figure}</div></li>`;
    })
    .join("");
  return `<div class="index-sheet" data-viewport="${narrow ? "360" : "desktop"}">
    <p class="brand">Harmonia</p>
    <h2 class="index-title">Atlas of phenomena</h2>
    <ol class="plates">${cards}</ol>
    <p class="index-foot">Figure pad ${QUALITY.figurePad}px · frame ${QUALITY.figureWidth}px wide · ${narrow ? "360px column" : "desktop sheet"}</p>
  </div>`;
}

function draw(specimen: AnySpecimen, params: Record<string, number>, stage: Stage): string {
  const state = specimen.simulate(params, specimen.seed);
  const figure = specimen.compose(state, params, stage, arrivalTime(specimen, params, stage));
  const size = frameSize(specimen.id, stage);
  const main = sceneToSvg(figure.main, { width: size.width, height: size.height, pad: QUALITY.figurePad, background: "#f7f3ea" });
  if (!figure.inset) return main;
  const inset = sceneToSvg(figure.inset, {
    width: 280,
    height: 180,
    pad: 12,
    background: "#f7f3ea",
  });
  return `${main}${inset}`;
}

function arrivalTime(specimen: AnySpecimen, params: Record<string, number>, stage: Stage): number {
  const base = specimen.timebase(params, stage);
  if (!base) return 0;
  if (stage.playback === "growth" || stage.playback === "terms") return base.max;
  if (stage.figure?.view === "pair") return base.max * 0.27;
  return base.max * 0.12;
}

function escapeText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function escapeAttr(value: string): string {
  return escapeText(value).replaceAll('"', "&quot;");
}
