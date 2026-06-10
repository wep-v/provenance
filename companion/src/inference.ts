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

  // Drafting moves ONLY on text flow or generation intent — never on time
  // alone. An hour of research in Claude with nothing copied out is research,
  // not drafting; the same hour with 2,000 chars copied out is delegation.
  if (summary.aiTextIntoWork > 0) phases.drafting.level = 3;
  else if (summary.aiCopiedChars > 400) phases.drafting.level = 3;
  else if (summary.aiCopiedChars > 0) phases.drafting.level = 2;
  else if (summary.generatePrompts > 0) phases.drafting.level = 2;

  // Research: AI time and asking-shaped prompts.
  if (summary.askPrompts >= 5 || summary.aiTimeShare > 0.25) phases.research.level = 2;
  else if (summary.askPrompts >= 1 || summary.aiTimeShare > 0.05) phases.research.level = 1;

  // Refinement: the creator's own text going INTO the AI, refine-shaped
  // prompts, or small AI imports that read as touch-ups.
  if (summary.pastedIntoAiChars > 200 || summary.refinePrompts > 0) {
    phases.refinement.level = Math.max(phases.refinement.level, 2) as 2;
  } else if (summary.aiCopiedChars > 0 && summary.aiCopiedChars <= 400) {
    phases.refinement.level = Math.max(phases.refinement.level, 1) as 1;
  }

  // Conception and production have no observable signal — left at 0 for the
  // human to declare.
  return phases;
}

/** Maps the ambient ledger into the PRV1 evidence shape, coverage included. */
export function toEvidence(
  ledger: SessionLedger,
  summary: LedgerSummary,
  sensors: string[] = ["companion"],
): Evidence {
  const deep =
    ledger.prompts.length > 0 || ledger.pastedIntoAiChars > 0 || ledger.aiTextIntoWork.length > 0;
  return {
    ...(deep
      ? {
          aiInteraction: {
            askPrompts: summary.askPrompts,
            generatePrompts: summary.generatePrompts,
            refinePrompts: summary.refinePrompts,
            promptChars: summary.promptChars,
            pastedIntoAiChars: summary.pastedIntoAiChars,
            aiTextIntoWork: summary.aiTextIntoWork,
          },
        }
      : {}),
    sensors,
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
