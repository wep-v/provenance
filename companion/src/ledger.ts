import type { AppCategory } from "./registry";

/** A copy event: text entered the clipboard while some app was frontmost. */
export interface CopyEvent {
  source: AppCategory;
  app: string;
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
}

export function emptyLedger(startedAt: string): SessionLedger {
  return {
    startedAt,
    seconds: { ai: 0, creation: 0, other: 0 },
    observedSeconds: 0,
    unobservedSeconds: 0,
    copies: [],
  };
}

export function addObserved(ledger: SessionLedger, seconds: number): SessionLedger {
  return { ...ledger, observedSeconds: ledger.observedSeconds + seconds };
}

/** A tracking gap — e.g. the companion was quit and relaunched mid-session. */
export function addUnobserved(ledger: SessionLedger, seconds: number): SessionLedger {
  return { ...ledger, unobservedSeconds: ledger.unobservedSeconds + seconds };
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
}

export function summarize(ledger: SessionLedger): LedgerSummary {
  const { ai, creation, other } = ledger.seconds;
  const active = ai + creation + other;
  const aiCopies = ledger.copies.filter((c) => c.source === "ai");
  return {
    activeSeconds: active,
    aiSeconds: ai,
    creationSeconds: creation,
    aiTimeShare: active === 0 ? 0 : ai / active,
    aiCopiedChars: aiCopies.reduce((n, c) => n + c.chars, 0),
    humanCopiedChars: ledger.copies
      .filter((c) => c.source !== "ai")
      .reduce((n, c) => n + c.chars, 0),
    aiCopyEvents: aiCopies.length,
    observedSeconds: ledger.observedSeconds,
    unobservedSeconds: ledger.unobservedSeconds,
  };
}
