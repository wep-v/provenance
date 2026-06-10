import {
  PHASES,
  PHASE_META,
  TIERS,
  type AttestationGrade,
  type Evidence,
  type PhaseDeclarations,
  type PhaseId,
  type Score,
  type SealedScore,
  type TierId,
} from "./types";

export function defaultPhases(): PhaseDeclarations {
  const out = {} as PhaseDeclarations;
  for (const id of PHASES) {
    out[id] = { level: 0, applicable: true };
  }
  return out;
}

export function tierFor(human: number): TierId {
  for (const tier of TIERS) {
    if (human >= tier.min) return tier.id;
  }
  return "ai-made";
}

/**
 * human = 100 − Σ wᵢ·(levelᵢ/4), where weights are the phase defaults
 * renormalized over applicable phases to sum to 100.
 */
export function computeScore(phases: PhaseDeclarations): Score {
  const applicable = PHASES.filter((id) => phases[id].applicable);
  if (applicable.length === 0) {
    throw new Error("At least one phase must be applicable to score a work.");
  }
  const totalWeight = applicable.reduce(
    (sum, id) => sum + PHASE_META[id].weight,
    0,
  );

  let aiExact = 0;
  const phaseBreakdown = {} as Score["phaseBreakdown"];
  for (const id of PHASES) {
    const decl = phases[id];
    const weight = decl.applicable
      ? (PHASE_META[id].weight / totalWeight) * 100
      : 0;
    const aiPoints = weight * (decl.level / 4);
    aiExact += aiPoints;
    phaseBreakdown[id as PhaseId] = {
      weight: round2(weight),
      level: decl.level,
      aiPoints: round2(aiPoints),
      applicable: decl.applicable,
    };
  }

  const ai = clamp(Math.round(aiExact), 0, 100);
  const human = 100 - ai;
  return { human, ai, tier: tierFor(human), phaseBreakdown };
}

/**
 * Observation depth from the sealed sensor list. Deep observation (the
 * Studio's full-page view, or the companion plus the extension's opt-in
 * deep mode) is what the top attestation grade requires: less transparency
 * caps the grade, by design — receivers should know how deeply the session
 * could be seen, not just how much of it was watched.
 */
export function observationDepth(sensors?: string[]): "deep" | "standard" | "none" {
  if (!sensors || sensors.length === 0) return "none";
  if (sensors.includes("studio")) return "deep";
  // A browser extension alone cannot vouch for the machine: another browser
  // (or another window without the extension) could be doing the AI work.
  // Deep requires the machine-level observer (companion) PLUS the extension's
  // deep mode — each covers the other's blind spot.
  if (sensors.includes("companion") && sensors.includes("extension.deep")) return "deep";
  return "standard";
}

/**
 * The score that gets sealed: the declared score weighted by how much of the
 * session was actually observed, with unobserved time scored as 50/50.
 *
 *   human = coverage·declared + (1 − coverage)·50
 *
 * Grade: coverage sets it (≥0.9 A, ≥0.3 B), then transparency caps it —
 * standard observation tops out at B, no sensors at C. No coverage record at
 * all means declaration-only: full pull to 50, Grade C.
 */
export function computeSealedScore(
  phases: PhaseDeclarations,
  evidence?: Evidence,
): SealedScore {
  const declared = computeScore(phases);
  const cov = evidence?.coverage;
  let ratio = 0;
  if (cov) {
    const total = cov.observedSeconds + cov.unobservedSeconds;
    ratio = total <= 0 ? 0 : clamp(cov.observedSeconds / total, 0, 1);
  }
  const human = clamp(Math.round(ratio * declared.human + (1 - ratio) * 50), 0, 100);
  let grade: AttestationGrade = cov && ratio >= 0.9 ? "A" : cov && ratio >= 0.3 ? "B" : "C";
  const depth = observationDepth(evidence?.sensors);
  if (depth === "standard" && grade === "A") grade = "B";
  if (depth === "none") grade = "C";
  return {
    human,
    ai: 100 - human,
    tier: tierFor(human),
    declaredHuman: declared.human,
    coverageRatio: Math.round(ratio * 1000) / 1000,
    grade,
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
