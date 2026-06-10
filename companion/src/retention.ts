import type { SessionLedger } from "./ledger";

/**
 * Privacy retention: behavioral detail (which app, which site, when) is the
 * sensitive part of the ledger — the aggregate counts are not. Once detail
 * has served its purpose (the work it fed was sealed) and aged past the
 * retention horizon, it is folded into anonymous aggregates and deleted.
 *
 * The cardinal rule, per design: NOTHING that an unsealed work might still
 * need is ever deleted. Events newer than the last seal are untouchable
 * regardless of age; deletion only applies behind the last seal.
 */

/** A seal that happened: when, and when its session had started. */
export interface StampRecord {
  at: string;
  sessionStartedAt: string;
}

export const MIN_HORIZON_DAYS = 14;
export const MAX_HORIZON_DAYS = 180;
const DAY_MS = 86_400_000;

/**
 * The horizon adapts to how this person actually works: someone whose
 * projects culminate in days keeps days of detail; someone with months-long
 * projects keeps months. Horizon = 2× the longest observed session→seal
 * span, clamped to [14, 180] days.
 */
export function adaptiveHorizonDays(stamps: StampRecord[]): number {
  let longestDays = 0;
  for (const s of stamps) {
    const span = (Date.parse(s.at) - Date.parse(s.sessionStartedAt)) / DAY_MS;
    if (span > longestDays) longestDays = span;
  }
  return Math.min(MAX_HORIZON_DAYS, Math.max(MIN_HORIZON_DAYS, Math.ceil(longestDays * 2)));
}

/** Aggregates of pruned detail — kept so evidence totals stay truthful. */
export interface FoldedAggregates {
  aiCopiedChars: number;
  humanCopiedChars: number;
  aiCopyEvents: number;
  askPrompts: number;
  generatePrompts: number;
  refinePrompts: number;
  promptChars: number;
  aiTextIntoWork: number;
}

export function emptyFolded(): FoldedAggregates {
  return {
    aiCopiedChars: 0,
    humanCopiedChars: 0,
    aiCopyEvents: 0,
    askPrompts: 0,
    generatePrompts: 0,
    refinePrompts: 0,
    promptChars: 0,
    aiTextIntoWork: 0,
  };
}

/**
 * Folds prunable event detail into aggregates and removes it. An event is
 * prunable only if it is BOTH older than the horizon AND older than the last
 * seal (i.e. the work it fed is finished). With no seal on record, nothing
 * is pruned — in-progress work keeps its evidence indefinitely.
 */
export function pruneLedger(
  ledger: SessionLedger,
  nowMs: number,
  lastSealAt: string | null,
  horizonDays: number,
): SessionLedger {
  if (!lastSealAt) return ledger;
  const cutoff = Math.min(nowMs - horizonDays * DAY_MS, Date.parse(lastSealAt));
  const prunable = (at: string) => Date.parse(at) < cutoff;

  const folded = { ...(ledger.folded ?? emptyFolded()) };
  const copies = ledger.copies.filter((c) => {
    if (!prunable(c.at)) return true;
    if (c.source === "ai") {
      folded.aiCopiedChars += c.chars;
      folded.aiCopyEvents += 1;
    } else {
      folded.humanCopiedChars += c.chars;
    }
    return false;
  });
  const prompts = ledger.prompts.filter((p) => {
    if (!prunable(p.at)) return true;
    if (p.intent === "ask") folded.askPrompts += 1;
    else if (p.intent === "generate") folded.generatePrompts += 1;
    else folded.refinePrompts += 1;
    folded.promptChars += p.chars;
    return false;
  });
  const aiTextIntoWork = ledger.aiTextIntoWork.filter((e) => {
    if (!prunable(e.at)) return true;
    folded.aiTextIntoWork += 1;
    return false;
  });

  return { ...ledger, copies, prompts, aiTextIntoWork, folded };
}
