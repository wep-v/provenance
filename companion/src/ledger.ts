import type { AppCategory } from "./registry";

/** A copy event: text entered the clipboard while some app was frontmost. */
export interface CopyEvent {
  source: AppCategory;
  app: string;
  chars: number;
  at: string;
}

/** A classified AI prompt observed under deep observation (category only). */
export interface PromptEvent {
  intent: "ask" | "generate" | "refine";
  chars: number;
  at: string;
}

/** The ambient session record — everything the companion has observed. */
export interface SessionLedger {
  startedAt: string;
  seconds: Record<AppCategory, number>;
  /** Total seconds the companion was running this session (active or idle). */
  observedSeconds: number;
  /** Seconds inside the session it was closed or otherwise blind. */
  unobservedSeconds: number;
  copies: CopyEvent[];
  /** Deep observation (opt-in) — prompt intents, locally classified. */
  prompts: PromptEvent[];
  /** Chars pasted INTO AI tools — the creator feeding their own text in. */
  pastedIntoAiChars: number;
  /** AI copy-outs matched (size+time) to pastes into creation tools. */
  aiTextIntoWork: { chars: number; at: string }[];
  /** Aggregates of privacy-pruned detail (see retention.ts) — totals stay true. */
  folded?: import("./retention").FoldedAggregates;
  /** Blackouts: each stretch the tracker was closed or blind, individually. */
  gaps?: { at: string; seconds: number }[];
}

export function emptyLedger(startedAt: string): SessionLedger {
  return {
    startedAt,
    seconds: { ai: 0, creation: 0, other: 0 },
    observedSeconds: 0,
    unobservedSeconds: 0,
    copies: [],
    prompts: [],
    pastedIntoAiChars: 0,
    aiTextIntoWork: [],
  };
}

export function addPrompt(ledger: SessionLedger, event: PromptEvent): SessionLedger {
  return { ...ledger, prompts: [...ledger.prompts, event] };
}

export function addObserved(ledger: SessionLedger, seconds: number): SessionLedger {
  return { ...ledger, observedSeconds: ledger.observedSeconds + seconds };
}

/** A tracking gap — e.g. the companion was quit and relaunched mid-session. */
export function addUnobserved(
  ledger: SessionLedger,
  seconds: number,
  at?: string,
): SessionLedger {
  return {
    ...ledger,
    unobservedSeconds: ledger.unobservedSeconds + seconds,
    gaps: at ? [...(ledger.gaps ?? []), { at, seconds }] : ledger.gaps,
  };
}

export function addTime(
  ledger: SessionLedger,
  category: AppCategory,
  seconds: number,
): SessionLedger {
  return {
    ...ledger,
    seconds: { ...ledger.seconds, [category]: ledger.seconds[category] + seconds },
  };
}

export function addCopy(ledger: SessionLedger, event: CopyEvent): SessionLedger {
  return { ...ledger, copies: [...ledger.copies, event] };
}

export interface LedgerSummary {
  activeSeconds: number;
  aiSeconds: number;
  creationSeconds: number;
  /** 0–1 share of active time spent in AI tools. */
  aiTimeShare: number;
  aiCopiedChars: number;
  humanCopiedChars: number;
  aiCopyEvents: number;
  observedSeconds: number;
  unobservedSeconds: number;
  askPrompts: number;
  generatePrompts: number;
  refinePrompts: number;
  promptChars: number;
  pastedIntoAiChars: number;
  aiTextIntoWork: number;
}

export function summarize(ledger: SessionLedger): LedgerSummary {
  const { ai, creation, other } = ledger.seconds;
  const active = ai + creation + other;
  const aiCopies = ledger.copies.filter((c) => c.source === "ai");
  const f = ledger.folded;
  return {
    activeSeconds: active,
    aiSeconds: ai,
    creationSeconds: creation,
    aiTimeShare: active === 0 ? 0 : ai / active,
    aiCopiedChars: aiCopies.reduce((n, c) => n + c.chars, f?.aiCopiedChars ?? 0),
    humanCopiedChars: ledger.copies
      .filter((c) => c.source !== "ai")
      .reduce((n, c) => n + c.chars, f?.humanCopiedChars ?? 0),
    aiCopyEvents: aiCopies.length + (f?.aiCopyEvents ?? 0),
    observedSeconds: ledger.observedSeconds,
    unobservedSeconds: ledger.unobservedSeconds,
    askPrompts: ledger.prompts.filter((p) => p.intent === "ask").length + (f?.askPrompts ?? 0),
    generatePrompts:
      ledger.prompts.filter((p) => p.intent === "generate").length + (f?.generatePrompts ?? 0),
    refinePrompts:
      ledger.prompts.filter((p) => p.intent === "refine").length + (f?.refinePrompts ?? 0),
    promptChars: ledger.prompts.reduce((n, p) => n + p.chars, f?.promptChars ?? 0),
    pastedIntoAiChars: ledger.pastedIntoAiChars,
    aiTextIntoWork: ledger.aiTextIntoWork.length + (f?.aiTextIntoWork ?? 0),
  };
}
