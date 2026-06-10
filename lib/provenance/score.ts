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
 * The score that gets sealed: the declared score weighted by how much of the
 * session was actually observed, with unobserved time scored as 50/50.
 *
 *   human = coverage·declared + (1 − coverage)·50
 *
 * No coverage record at all means declaration-only: full pull to 50, Grade C.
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
  const grade: AttestationGrade = cov && ratio >= 0.9 ? "A" : cov && ratio >= 0.3 ? "B" : "C";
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
