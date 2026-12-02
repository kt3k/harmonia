import fs from "node:fs";
import path from "node:path";
import esbuild from "esbuild";
import { runChecks, type SpecimenReport } from "../core/check.js";
import { repoRoot } from "../core/paths.js";
import { sceneToSvg } from "../core/scene.js";
import { specimens } from "../specimens/registry.js";
import type { AnySpecimen } from "../specimens/types.js";

const plateExport: Record<string, string> = {
  phyllotaxis: "phyllotaxisPlate",
  fourier: "fourierPlate",
  resonance: "resonancePlate",
};

export type BuildResult = {
  outDir: string;
  reports: SpecimenReport[];
};

export async function buildSite(outDir = path.join(repoRoot(), "dist"), list: AnySpecimen[] = specimens): Promise<BuildResult> {
  const reports = list.map((specimen) => runChecks(specimen));
  const failed = reports.filter((report) => !report.ok);
  if (failed.length > 0) {
    const summary = failed.map((report) => `${report.specimen}: ${report.fixes[0] ?? "failed"}`).join("\n");
    throw new Error(`検定を通らない標本は図譜に入れません。\n${summary}`);
  }
  const root = repoRoot();
  const css = fs.readFileSync(path.join(root, "src/html/atlas.css"), "utf8");
  fs.mkdirSync(outDir, { recursive: true });
  const cards: string[] = [];
  for (const specimen of list) {
    const report = reports.find((item) => item.specimen === specimen.id);
    if (!report) continue;
    const js = await bundlePlate(root, specimen.id);
    const html = renderPlate({ specimen, css, js, report });
    const dir = path.join(outDir, specimen.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), html);
    cards.push(renderCard(specimen));
  }
  fs.writeFileSync(path.join(outDir, "index.html"), renderIndex(css, cards.join("\n")));
  return { outDir, reports };
}

async function bundlePlate(root: string, id: string): Promise<string> {
  const exported = plateExport[id];
  if (!exported) throw new Error(`no plate export for ${id}`);
  const source = `
    import { mount } from ${JSON.stringify(path.join(root, "src/html/mount.ts"))};
    import { ${exported} as plate } from ${JSON.stringify(path.join(root, "src/specimens", id, "index.ts"))};
    const node = document.getElementById("colophon-data");
    const colophon = node && node.textContent ? JSON.parse(node.textContent) : null;
    const root = document.getElementById("app");
    if (root) mount(root, plate, colophon);
  `;
  const result = await esbuild.build({
    stdin: {
      contents: source,
      resolveDir: path.join(root, "src"),
      sourcefile: `${id}-plate.ts`,
      loader: "ts",
    },
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    write: false,
    legalComments: "none",
  });
  const file = result.outputFiles?.[0];
  if (!file) throw new Error(`empty bundle for ${id}`);
  return file.text.replaceAll("</script", "<\\/script");
}

function renderPlate(options: { specimen: AnySpecimen; css: string; js: string; report: SpecimenReport }): string {
  const { specimen, css, js, report } = options;
  const colophon = {
    ok: report.ok,
    seed: report.seed,
    checks: report.checks.map((check) => check.id),
    specimen: specimen.id,
  };
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plate ${escapeText(specimen.meta.plate)} ${escapeText(specimen.meta.title)} — Harmonia</title>
<style>${css}</style>
</head>
<body>
<main id="app"></main>
<script type="application/json" id="colophon-data">${JSON.stringify(colophon).replaceAll("<", "\\u003c")}</script>
<script>${js}</script>
<noscript><p>この図譜は画面上の操作で数式を動かします。JavaScript を有効にしてください。</p></noscript>
</body>
</html>
`;
}

function renderCard(specimen: AnySpecimen): string {
  const stage = specimen.meta.stages[specimen.meta.previewStage] ?? specimen.meta.stages[0];
  if (!stage) throw new Error(`no stage for ${specimen.id}`);
  const base = specimen.timebase(specimen.defaults, stage);
  const time = stage.figure?.view === "pair" ? (base?.max ?? 1) * 0.27 : stage.playback === "orbit" ? (base?.max ?? 1) * 0.12 : 1;
  const state = specimen.simulate(specimen.defaults, specimen.seed);
  const figure = specimen.compose(state, specimen.defaults, stage, time);
  const svg = sceneToSvg(figure.main, { width: 720, height: stage.figure?.view === "pair" ? 420 : 720, background: "#f7f3ea", pad: 28 });
  return `<li><a href="${specimen.id}/index.html">
    <div class="thumb">${svg}</div>
    <div class="card-body">
      <p class="plate-no">Plate ${escapeText(specimen.meta.plate)}</p>
      <h2>${escapeText(specimen.meta.title)}</h2>
      <p class="latin">${escapeText(specimen.meta.latin)}</p>
      <p>${escapeText(specimen.meta.summary)}</p>
    </div>
  </a></li>`;
}

function renderIndex(css: string, cards: string): string {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Harmonia — 現象の図譜</title>
<style>${css}</style>
</head>
<body class="index-body">
<div class="index-sheet">
  <header class="index-mast">
    <div>
      <p class="brand">Harmonia</p>
      <h1 class="index-title">現象の図譜</h1>
      <p class="lede">数式から描き、保存則と対称性で検定する。景を追うと、なぜその形になるのかが段階的に開いていきます。</p>
    </div>
    <p class="latin">Atlas phenomenorum</p>
  </header>
  <ol class="plates">
    ${cards}
  </ol>
  <p class="index-foot">harmonia check --json · 既定の標本は検定済み · 同じ種から同じ図</p>
</div>
</body>
</html>
`;
}

function escapeText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function defaultOutDir(): string {
  return path.join(repoRoot(), "dist");
}
