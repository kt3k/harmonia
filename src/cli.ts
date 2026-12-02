import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import esbuild from "esbuild";
import { finalizeBatch, formatReport, runAllChecks, runChecks, type BatchReport } from "./core/check.js";
import { repoRoot } from "./core/paths.js";
import { writeReview } from "./core/review.js";
import { buildSite } from "./build/site.js";
import { getSpecimen, specimens } from "./specimens/registry.js";
import { verifySite } from "./verify/site.js";

type Parsed = {
  command: string;
  positionals: string[];
  json: boolean;
  out: string;
  port: number;
  seed?: number;
  set: Record<string, number>;
  outSet: boolean;
};

const help = `Harmonia — an atlas of phenomena

  harmonia check [specimen] --json [--set key=value] [--seed n]
  harmonia build [--out dist]
  harmonia verify [--out dist] --json
  harmonia review [--out dist/review] [--json]
  harmonia serve [--out dist] [--port 4173]
  harmonia list

The atlas is phyllotaxis, fourier, resonance, lissajous, chladni, wallpaper, pendulum, twoslit, logistic, epicycloid, analemma, and kepler.
check tests conservation, symmetry, numerical error, and divergence.
A failed law returns a Fix: and exits 1. Quality warnings stay in the report and do not fail the law.
verify exits 1 when the built pages are unsound or an unwaived quality warning remains.
review writes desktop, 360px, trial-variant, and index sheets.
`;

async function main(argv: string[]): Promise<number> {
  const args = parseArgs(argv);
  if (args.command === "help" || args.command === "--help" || args.command === "-h") {
    process.stdout.write(help);
    return 0;
  }
  if (args.command === "list") {
    for (const specimen of specimens) {
      process.stdout.write(`${specimen.id}\tPlate ${specimen.meta.plate}\t${specimen.meta.title}\n`);
    }
    return 0;
  }
  if (args.command === "check") {
    return commandCheck(args);
  }
  if (args.command === "build") {
    const result = await buildSite(args.out);
    await emitCli();
    process.stdout.write(`built ${result.outDir}\n`);
    for (const report of result.reports) {
      process.stdout.write(`  ${report.specimen}  ${report.checks.length} checks\n`);
    }
    return 0;
  }
  if (args.command === "verify") {
    const report = verifySite(args.out);
    if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    else if (report.ok) process.stdout.write(`verified ${report.pages.length} pages\n`);
    else process.stderr.write(`${report.problems.join("\n")}\n`);
    return report.ok ? 0 : 1;
  }
  if (args.command === "review") {
    const out = args.outSet ? args.out : path.join(repoRoot(), "dist", "review");
    const written = writeReview(out);
    if (args.json) process.stdout.write(`${JSON.stringify(written, null, 2)}\n`);
    else {
      process.stdout.write(`review sheets ${written.outDir}\n`);
      process.stdout.write(`  warnings ${written.warnings}\n`);
    }
    return written.ok && written.qualityOk ? 0 : 1;
  }
  if (args.command === "serve") {
    await serve(args.out, args.port);
    return 0;
  }
  process.stderr.write(`Unknown command: ${args.command || "(none)"}\n\n${help}`);
  return 2;
}

function commandCheck(args: Parsed): number {
  const id = args.positionals[0];
  if (Object.keys(args.set).length > 0 && !id) {
    process.stderr.write("Fix: --set applies only when a single specimen is named. Example: harmonia check phyllotaxis --set angleDeg=90 --json\n");
    return 2;
  }
  try {
    if (!id) {
      const report = runAllChecks(specimens, { seed: args.seed });
      writeCheck(report, args.json);
      return report.ok ? 0 : 1;
    }
    const specimen = getSpecimen(id);
    if (!specimen) {
      process.stderr.write(`Unknown specimen: ${id}\n`);
      return 2;
    }
    const report = runChecks(specimen, { params: args.set, seed: args.seed });
    const batch: BatchReport = finalizeBatch([report]);
    writeCheck(batch, args.json);
    return report.ok ? 0 : 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Fix: ${message}\n`);
    return 2;
  }
}

function writeCheck(report: BatchReport, json: boolean): void {
  if (json) {
    process.stdout.write(formatReport(report));
    return;
  }
  for (const result of report.results) {
    const mark = result.ok ? "pass" : "fail";
    process.stdout.write(`${result.specimen}  ${mark}  ${result.checks.length} checks  ${result.warnings.length} warnings\n`);
    for (const fix of result.fixes) process.stdout.write(`  ${fix}\n`);
    for (const warning of result.warnings) process.stdout.write(`  ${warning.fix}\n`);
  }
  for (const warning of report.design.warnings) process.stdout.write(`design  ${warning.fix}\n`);
}

async function emitCli(): Promise<void> {
  const root = repoRoot();
  const outfile = path.join(root, "dist", "cli.js");
  await esbuild.build({
    entryPoints: [path.join(root, "src", "cli.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    banner: { js: "#!/usr/bin/env node" },
    external: ["esbuild"],
  });
  fs.chmodSync(outfile, 0o755);
}

function serve(root: string, port: number): Promise<void> {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const cleaned = decodeURIComponent(url.pathname).replace(/^[/\\]+/, "");
    const file = path.resolve(root, cleaned === "" ? "index.html" : cleaned);
    const base = path.resolve(root);
    if (file !== base && !file.startsWith(base + path.sep)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, "index.html") : file;
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": contentType(target), "cache-control": "no-cache" });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      process.stdout.write(`http://127.0.0.1:${port}\n`);
      resolve();
    });
  });
}

function contentType(file: string): string {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  return "application/octet-stream";
}

function parseArgs(argv: string[]): Parsed {
  const parsed: Parsed = {
    command: argv[0] ?? "help",
    positionals: [],
  json: false,
  out: path.join(repoRoot(), "dist"),
  outSet: false,
  port: 4173,
  set: {},
};
  for (let i = 1; i < argv.length; i++) {
    const token = argv[i];
    if (token === undefined) continue;
    if (token === "--json") parsed.json = true;
    else if (token === "--out") {
      parsed.out = path.resolve(argv[++i] ?? parsed.out);
      parsed.outSet = true;
    }
    else if (token === "--port") parsed.port = Number(argv[++i] ?? parsed.port);
    else if (token === "--seed") parsed.seed = Number(argv[++i]);
    else if (token === "--set") {
      const pair = argv[++i] ?? "";
      const eq = pair.indexOf("=");
      if (eq <= 0) throw new Error(`--set must be key=value: ${pair}`);
      const value = Number(pair.slice(eq + 1));
      if (!Number.isFinite(value)) throw new Error(`--set ${pair} is not a number`);
      parsed.set[pair.slice(0, eq)] = value;
    } else if (token.startsWith("--set=")) {
      const pair = token.slice("--set=".length);
      const eq = pair.indexOf("=");
      if (eq <= 0) throw new Error(`--set must be key=value`);
      parsed.set[pair.slice(0, eq)] = Number(pair.slice(eq + 1));
    } else if (token.startsWith("-")) {
      throw new Error(`Unknown option: ${token}`);
    } else parsed.positionals.push(token);
  }
  return parsed;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 2;
  });
