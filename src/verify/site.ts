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
    problems.push("dist/index.html is missing. Run harmonia build first.");
  } else {
    const index = fs.readFileSync(indexPath, "utf8");
    pages.push(indexPath);
    if (!index.includes("<svg")) problems.push("The atlas index has no SVG drawn from the simulation.");
    if (externalReference(index)) problems.push("The index HTML refers to an external URL.");
    for (const specimen of specimens) {
      if (!index.includes(`${specimen.id}/index.html`)) {
        problems.push(`The index does not link to ${specimen.id}.`);
      }
    }
  }
  for (const specimen of specimens) {
    const pagePath = path.join(outDir, specimen.id, "index.html");
    if (!fs.existsSync(pagePath)) {
      problems.push(`${specimen.id}/index.html is missing.`);
      continue;
    }
    pages.push(pagePath);
    const html = fs.readFileSync(pagePath, "utf8");
    if (html.length < 8_000) problems.push(`The HTML for ${specimen.id} is too small.`);
    if (!html.includes('id="app"')) problems.push(`${specimen.id} has no #app.`);
    if (!html.includes('id="colophon-data"')) problems.push(`${specimen.id} has no verification colophon.`);
    if (!html.includes(`"specimen":"${specimen.id}"`) && !html.includes(`"specimen": "${specimen.id}"`)) {
      problems.push(`The colophon of ${specimen.id} does not name the specimen.`);
    }
    if (!html.includes('"ok":true') && !html.includes('"ok": true')) {
      problems.push(`The colophon of ${specimen.id} is not marked verified.`);
    }
    if (!html.includes("sceneToSvg") && !html.includes("<svg") && !html.includes("figure-host")) {
      problems.push(`${specimen.id} has nowhere to draw the figure.`);
    }
    if (/<script[^>]+src=/i.test(html)) problems.push(`${specimen.id} loads an external script.`);
    if (/<link[^>]+href=/i.test(html)) problems.push(`${specimen.id} loads an external stylesheet.`);
    if (externalReference(html)) problems.push(`${specimen.id} refers to an external URL.`);
    if (!html.includes(specimen.meta.title)) problems.push(`The bundle for ${specimen.id} has no title.`);
  }
  return { ok: problems.length === 0, outDir, pages, problems };
}

function externalReference(html: string): boolean {
  const withoutNamespace = html.replaceAll("http://www.w3.org/2000/svg", "");
  return /https?:\/\//i.test(withoutNamespace);
}
