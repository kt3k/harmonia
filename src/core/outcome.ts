import type { CheckOutcome } from "../specimens/types.js";

export function pass(detail: string): CheckOutcome {
  return { ok: true, detail };
}

export function fail(detail: string, fix: string): CheckOutcome {
  const text = fix.startsWith("Fix:") ? fix : `Fix: ${fix}`;
  return { ok: false, detail, fix: text };
}
