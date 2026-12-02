import type { AnySpecimen, Specimen } from "../specimens/types.js";
import { mergeParams } from "../specimens/types.js";
import { fail, pass } from "./outcome.js";
import {
  auditReadingShell,
  auditSpecimen,
  auditStylesheet,
  readAtlasCss,
  readReadingShell,
  type QualityWarning,
} from "./quality.js";

export { fail, pass };

export const HARMONIA_VERSION = "0.1.0";

export type CheckRow = {
  id: string;
  kind: string;
  title: string;
  law: string;
  ok: boolean;
  detail: string;
  fix?: string;
};

export type SpecimenReport = {
  specimen: string;
  ok: boolean;
  qualityOk: boolean;
  seed: number;
  params: Record<string, number>;
  elapsedMs: number;
  checks: CheckRow[];
  fixes: string[];
  warnings: QualityWarning[];
  waived: QualityWarning[];
};

export type DesignReport = {
  warnings: QualityWarning[];
};

export type BatchReport = {
  version: string;
  ok: boolean;
  qualityOk: boolean;
  results: SpecimenReport[];
  design: DesignReport;
};

export function runChecks<P extends Record<string, number>, S>(
  specimen: Specimen<P, S>,
  options?: {
    params?: Partial<P>;
    seed?: number;
    simulate?: (params: P, seed: number) => S;
  },
): SpecimenReport {
  const params = mergeParams(specimen.defaults, options?.params);
  const seed = options?.seed ?? specimen.seed;
  const simulate = options?.simulate ?? specimen.simulate;
  const started = performance.now();
  const state = simulate(params, seed);
  const checks: CheckRow[] = [];
  for (const check of specimen.checks) {
    const outcome = check.run({ params, seed, state, simulate });
    if (!outcome.ok && !outcome.fix.startsWith("Fix:")) {
      throw new Error(`check ${specimen.id}/${check.id} returned a failure without Fix:`);
    }
    checks.push({
      id: check.id,
      kind: check.kind,
      title: check.title,
      law: check.law,
      ok: outcome.ok,
      detail: outcome.detail,
      ...(outcome.ok ? {} : { fix: outcome.fix }),
    });
  }
  const fixes = checks.flatMap((row) => (row.fix ? [row.fix] : []));
  const quality = auditSpecimen(specimen as unknown as AnySpecimen);
  return {
    specimen: specimen.id,
    ok: fixes.length === 0,
    qualityOk: quality.warnings.length === 0,
    seed,
    params,
    elapsedMs: Math.round((performance.now() - started) * 1000) / 1000,
    checks,
    fixes,
    warnings: quality.warnings,
    waived: quality.waived,
  };
}

export function runAllChecks<P extends Record<string, number>, S>(
  specimens: Array<Specimen<P, S>>,
  options?: { params?: Partial<P>; seed?: number },
): BatchReport {
  const results = specimens.map((specimen) => runChecks(specimen, options));
  return finalizeBatch(results);
}

/** Law `ok` ignores craft warnings. `qualityOk` is false while a warning is open. */
export function finalizeBatch(results: SpecimenReport[], css?: string, shell?: string): BatchReport {
  let designWarnings: QualityWarning[] = [];
  try {
    designWarnings = [
      ...auditStylesheet(css ?? readAtlasCss()),
      ...auditReadingShell(shell ?? readReadingShell()),
    ];
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    designWarnings = [
      {
        id: "design_missing",
        severity: "warn",
        title: "The atlas design could not be read",
        scope: "design",
        measured: 0,
        threshold: 1,
        unit: "files",
        detail: message,
        fix: "Fix: Keep src/html/atlas.css and src/html/mount.ts where the quality audit can read them.",
      },
    ];
  }
  const design = { warnings: designWarnings };
  return {
    version: HARMONIA_VERSION,
    ok: results.every((result) => result.ok),
    qualityOk: results.every((result) => result.qualityOk) && design.warnings.length === 0,
    results,
    design,
  };
}

export function formatReport(report: BatchReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
