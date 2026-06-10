/**
 * Keystroke cadence analysis: composition vs transcription.
 *
 * Original writing is bursty — typing runs broken by thinking pauses at
 * clause boundaries, with frequent corrections. Copying text from another
 * screen (the "retype the AI output" evasion) produces a steady, pause-free,
 * correction-free rhythm. Only the summary below is ever sealed into a
 * certificate — raw timings never leave the page.
 */

export interface TypingSummary {
  /** Inter-key gaps analyzed. */
  samples: number;
  medianGapMs: number;
  /** Coefficient of variation of gaps (capped); high = bursty. */
  burstiness: number;
  /** Gaps over 2s (thinking pauses) per 100 keystrokes. */
  longPausesPer100: number;
  /** Deletions relative to keystrokes. */
  backspaceRatio: number;
  verdict: "composition" | "transcription" | "mixed" | "insufficient";
}

const MIN_SAMPLES = 80;
/** Gaps beyond this are idle returns, not typing rhythm. */
const MAX_GAP_MS = 10_000;
/** Pauses are counted separately; cap their weight in the variance. */
const CV_CAP_MS = 3_000;
const PAUSE_MS = 2_000;

export function analyzeCadence(gapsMs: number[], backspaces: number): TypingSummary {
  const gaps = gapsMs.filter((g) => g >= 0 && g <= MAX_GAP_MS);
  const n = gaps.length;
  const base: Omit<TypingSummary, "verdict"> = {
    samples: n,
    medianGapMs: 0,
    burstiness: 0,
    longPausesPer100: 0,
    backspaceRatio: 0,
  };
  if (n < MIN_SAMPLES) return { ...base, verdict: "insufficient" };

  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(n / 2)];

  const capped = gaps.map((g) => Math.min(g, CV_CAP_MS));
  const mean = capped.reduce((a, b) => a + b, 0) / n;
  const variance = capped.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const cv = mean === 0 ? 0 : Math.sqrt(variance) / mean;

  const longPausesPer100 = (gaps.filter((g) => g > PAUSE_MS).length / n) * 100;
  const backspaceRatio = backspaces / (n + backspaces);

  const compositionSignals = [
    longPausesPer100 >= 1.5,
    cv >= 0.85,
    backspaceRatio >= 0.04,
  ].filter(Boolean).length;
  const transcriptionLike =
    cv < 0.6 && longPausesPer100 < 0.8 && backspaceRatio < 0.02;

  const verdict =
    compositionSignals >= 2 ? "composition" : transcriptionLike ? "transcription" : "mixed";

  return {
    samples: n,
    medianGapMs: Math.round(median),
    burstiness: Math.round(cv * 100) / 100,
    longPausesPer100: Math.round(longPausesPer100 * 100) / 100,
    backspaceRatio: Math.round(backspaceRatio * 1000) / 1000,
    verdict,
  };
}

/**
 * Neutral descriptions: rhythm alone describes, it never accuses. Fast,
 * fluent writers type steadily too — a transcription-shaped rhythm only
 * warrants a warning when corroborated by an independent signal.
 */
export const TYPING_VERDICT_META: Record<TypingSummary["verdict"], string> = {
  composition: "Bursty rhythm with thinking pauses and corrections — consistent with live writing",
  transcription: "Steady, pause-free, correction-free rhythm",
  mixed: "No clear rhythm signature",
  insufficient: "Too little typing to analyze",
};
