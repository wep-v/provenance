import {
  PHASES,
  PHASE_META,
  TIERS,
  type PhaseDeclarations,
  type PhaseId,
  type Score,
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

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
