/**
 * Fail if built HTML would break when served from a project subpath
 * such as https://kt3k.github.io/harmonia/.
 *
 * Asset and navigation URLs must be relative, so the same files work from
 * a local server at / and from GitHub Pages under /harmonia/.
 *
 * Usage: node scripts/check-pages-links.mjs <site-dir> [base-path]
 */
import fs from "node:fs";
import path from "node:path";

const siteDir = path.resolve(process.argv[2] ?? "_site");
const basePath = normalizeBase(process.argv[3] ?? "/harmonia");
const origin = "https://kt3k.github.io";

const attrRe =
  /<(?:a|link|script|img|source|form|video|audio|iframe)\b[^>]*?\s(?:href|src|action|poster)\s*=\s*(['"])([^'"]*)\1/gi;
const urlRe = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;

function normalizeBase(value) {
  const withSlash = value.startsWith("/") ? value : `/${value}`;
  return withSlash.endsWith("/") ? withSlash : `${withSlash}/`;
}

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(file));
    else if (entry.name.endsWith(".html")) files.push(file);
  }
  return files;
}

function skip(value) {
  return value === "" || value.startsWith("#") || value.startsWith("data:") || value.startsWith("mailto:") || value.startsWith("javascript:");
}

function isRelative(value) {
  return !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith("/");
}

if (!fs.existsSync(siteDir)) {
  console.error(`missing site directory: ${siteDir}`);
  process.exit(1);
}

const files = walk(siteDir);
if (files.length === 0) {
  console.error(`no html files in ${siteDir}`);
  process.exit(1);
}

const problems = [];
let linkCount = 0;

for (const file of files) {
  const html = fs.readFileSync(file, "utf8").replaceAll("http://www.w3.org/2000/svg", "");
  const relPage = path.relative(siteDir, file).split(path.sep).join("/");
  const pageUrl = new URL(relPage, `${origin}${basePath}`);
  const refs = [];
  for (const match of html.matchAll(attrRe)) refs.push(match[2].trim());
  for (const match of html.matchAll(urlRe)) refs.push(match[2].trim());

  for (const value of refs) {
    if (skip(value)) continue;
    linkCount += 1;
    const where = `${relPage}: ${value}`;
    if (!isRelative(value)) {
      problems.push(`${where} is not a relative path. Use a relative URL so the site works at / and under ${basePath}`);
      continue;
    }
    let resolved;
    try {
      resolved = new URL(value, pageUrl);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      problems.push(`${where} could not be resolved (${message})`);
      continue;
    }
    if (resolved.origin !== origin || !resolved.pathname.startsWith(basePath)) {
      problems.push(`${where} resolves outside ${basePath} (${resolved.href})`);
      continue;
    }
    let rel = "";
    try {
      rel = decodeURIComponent(resolved.pathname.slice(basePath.length));
    } catch {
      problems.push(`${where} has an invalid escape in the path`);
      continue;
    }
    if (rel.endsWith("/")) rel += "index.html";
    const target = path.resolve(siteDir, rel);
    if (target !== siteDir && !target.startsWith(siteDir + path.sep)) {
      problems.push(`${where} escapes the site directory`);
      continue;
    }
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      problems.push(`${where} does not match a built file (${rel})`);
    }
  }
}

if (linkCount === 0) {
  problems.push("no navigational links found; the index should link to each plate with a relative href");
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}

console.log(`checked ${files.length} html files, ${linkCount} links, under ${basePath}`);
