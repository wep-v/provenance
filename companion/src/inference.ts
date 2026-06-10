import type { Evidence, PhaseDeclarations } from "../../lib/provenance";
import { defaultPhases } from "../../lib/provenance";
import type { LedgerSummary, SessionLedger } from "./ledger";

/**
 * Turns the observed session into a *suggested* phase ledger. Inference
 * proposes, the human declares — the raw evidence ships with the certificate
 * either way, so an optimistic declaration is visible for what it is.
 */
export function inferPhases(summary: LedgerSummary): PhaseDeclarations {
  const phases = defaultPhases();

  // Drafting: AI text entering the work is the strongest signal.
  if (summary.aiCopiedChars > 400) phases.drafting.level = 3;
  else if (summary.aiCopiedChars > 0) phases.drafting.level = 2;
  else if (summary.aiTimeShare > 0.3) phases.drafting.level = 2;
  else if (summary.aiTimeShare > 0.05) phases.drafting.level = 1;

  // Research: sustained time in AI tools without big text imports.
  if (summary.aiTimeShare > 0.25) phases.research.level = 2;
  else if (summary.aiTimeShare > 0.05) phases.research.level = 1;

  // Refinement: small AI imports read as touch-ups rather than drafting.
  if (summary.aiCopiedChars > 0 && summary.aiCopiedChars <= 400) {
    phases.refinement.level = Math.max(phases.refinement.level, 1) as 1;
  }

  // Conception and production have no observable signal in v1 — left at 0
  // for the human to declare.
  return phases;
}

/** Maps the ambient ledger into the PRV1 evidence shape, coverage included. */
export function toEvidence(ledger: SessionLedger, summary: LedgerSummary): Evidence {
  return {
    typedChars: summary.humanCopiedChars,
    pastedChars: summary.aiCopiedChars,
    pasteEvents: summary.aiCopyEvents,
    activeSeconds: summary.activeSeconds,
    aiAssists: ledger.copies
      .filter((c) => c.source === "ai")
      .map((c) => ({ phase: "drafting" as const, kind: `copy:${c.app}`, at: c.at })),
    coverage: {
      startedAt: ledger.startedAt,
      observedSeconds: Math.round(ledger.observedSeconds),
      unobservedSeconds: Math.round(ledger.unobservedSeconds),
    },
  };
}
