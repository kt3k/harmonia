import fs from "node:fs";
import path from "node:path";
import { specimens } from "../specimens/registry.js";

export type VerifyReport = {
  ok: boolean;
  outDir: string;
  pages: string[];
  problems: string[];
};

export function verifySite(outDir: string): VerifyReport {
  const problems: string[] = [];
  const pages: string[] = [];
  const indexPath = path.join(outDir, "index.html");
  if (!fs.existsSync(indexPath)) {
    problems.push("dist/index.html がありません。先に harmonia build を実行してください。");
  } else {
    const index = fs.readFileSync(indexPath, "utf8");
    pages.push(indexPath);
    if (!index.includes("<svg")) problems.push("図譜の索引に、シミュレーションから描いた SVG がありません。");
    if (externalReference(index)) problems.push("索引 HTML が外部 URL を参照しています。");
    for (const specimen of specimens) {
      if (!index.includes(`${specimen.id}/index.html`)) {
        problems.push(`索引から ${specimen.id} へリンクしていません。`);
      }
    }
  }
  for (const specimen of specimens) {
    const pagePath = path.join(outDir, specimen.id, "index.html");
    if (!fs.existsSync(pagePath)) {
      problems.push(`${specimen.id}/index.html がありません。`);
      continue;
    }
    pages.push(pagePath);
    const html = fs.readFileSync(pagePath, "utf8");
    if (html.length < 8_000) problems.push(`${specimen.id} の HTML が小さすぎます。`);
    if (!html.includes('id="app"')) problems.push(`${specimen.id} に #app がありません。`);
    if (!html.includes('id="colophon-data"')) problems.push(`${specimen.id} に検定の奥付がありません。`);
    if (!html.includes(`"specimen":"${specimen.id}"`) && !html.includes(`"specimen": "${specimen.id}"`)) {
      problems.push(`${specimen.id} の奥付に標本名がありません。`);
    }
    if (!html.includes('"ok":true') && !html.includes('"ok": true')) {
      problems.push(`${specimen.id} の奥付が検定済みになっていません。`);
    }
    if (!html.includes("sceneToSvg") && !html.includes("<svg") && !html.includes("figure-host")) {
      problems.push(`${specimen.id} に図の描画先がありません。`);
    }
    if (/<script[^>]+src=/i.test(html)) problems.push(`${specimen.id} が外部スクリプトを読んでいます。`);
    if (/<link[^>]+href=/i.test(html)) problems.push(`${specimen.id} が外部スタイルを読んでいます。`);
    if (externalReference(html)) problems.push(`${specimen.id} が外部 URL を参照しています。`);
    if (!html.includes(specimen.meta.title)) problems.push(`${specimen.id} の束に標題がありません。`);
  }
  return { ok: problems.length === 0, outDir, pages, problems };
}

function externalReference(html: string): boolean {
  const withoutNamespace = html.replaceAll("http://www.w3.org/2000/svg", "");
  return /https?:\/\//i.test(withoutNamespace);
}
