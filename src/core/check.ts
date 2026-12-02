import type { CheckOutcome, Specimen } from "../specimens/types.js";
import { mergeParams } from "../specimens/types.js";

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
  seed: number;
  params: Record<string, number>;
  elapsedMs: number;
  checks: CheckRow[];
  fixes: string[];
};

export type BatchReport = {
  version: string;
  ok: boolean;
  results: SpecimenReport[];
};

export function pass(detail: string): CheckOutcome {
  return { ok: true, detail };
}

export function fail(detail: string, fix: string): CheckOutcome {
  const text = fix.startsWith("Fix:") ? fix : `Fix: ${fix}`;
  return { ok: false, detail, fix: text };
}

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
  return {
    specimen: specimen.id,
    ok: fixes.length === 0,
    seed,
    params,
    elapsedMs: Math.round((performance.now() - started) * 1000) / 1000,
    checks,
    fixes,
  };
}

export function runAllChecks<P extends Record<string, number>, S>(
  specimens: Array<Specimen<P, S>>,
  options?: { params?: Partial<P>; seed?: number },
): BatchReport {
  const results = specimens.map((specimen) => runChecks(specimen, options));
  return {
    version: HARMONIA_VERSION,
    ok: results.every((result) => result.ok),
    results,
  };
}

export function formatReport(report: BatchReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
