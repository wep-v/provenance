/**
 * Provenance core types — the portable contract between the Studio (which
 * observes creation), the scoring engine, and the certificate layer.
 */

export const PHASES = [
  "conception",
  "research",
  "drafting",
  "refinement",
  "production",
] as const;

export type PhaseId = (typeof PHASES)[number];

export const PHASE_META: Record<
  PhaseId,
  { label: string; weight: number; description: string }
> = {
  conception: {
    label: "Conception",
    weight: 20,
    description: "Where the idea came from",
  },
  research: {
    label: "Research",
    weight: 10,
    description: "Gathering facts and references",
  },
  drafting: {
    label: "Drafting",
    weight: 40,
    description: "Creating the substance of the work",
  },
  refinement: {
    label: "Refinement",
    weight: 20,
    description: "Editing, restructuring, polishing",
  },
  production: {
    label: "Production",
    weight: 10,
    description: "Formatting and final assembly",
  },
};

/** AI involvement per phase, 0 (none) → 4 (fully autonomous). */
export type AiLevel = 0 | 1 | 2 | 3 | 4;

export const AI_LEVEL_META: Record<
  AiLevel,
  { label: string; description: string }
> = {
  0: { label: "None", description: "Entirely human" },
  1: { label: "Consulted", description: "AI answered questions; human did the work" },
  2: { label: "Collaborated", description: "Human and AI co-created" },
  3: { label: "Delegated", description: "AI produced it; human directed and reviewed" },
  4: { label: "Autonomous", description: "AI produced it; human passed it through" },
};

export interface PhaseDeclaration {
  level: AiLevel;
  /** false = this phase didn't occur for this work; its weight redistributes. */
  applicable: boolean;
  notes?: string;
  tools?: string[];
}

export type PhaseDeclarations = Record<PhaseId, PhaseDeclaration>;

/**
 * How much of the work's creation the tracker actually witnessed.
 * Unobserved time is scored as 50/50 human/AI — evasion by closing the
 * tracker costs trust instead of forging it.
 */
export interface Coverage {
  startedAt: string;
  /** Seconds the tracker was running across the session (active or idle). */
  observedSeconds: number;
  /** Seconds inside the session the tracker was closed or blind. */
  unobservedSeconds: number;
}

/** Signals observed during creation. Ships alongside declarations to keep them honest. */
export interface Evidence {
  typedChars: number;
  pastedChars: number;
  pasteEvents: number;
  activeSeconds: number;
  aiAssists: { phase: PhaseId; kind: string; at: string }[];
  coverage?: Coverage;
  /** Keystroke-rhythm summary (no raw timings); see lib/provenance/cadence.ts. */
  typing?: import("./cadence").TypingSummary;
  /**
   * What the ambient tracker (Provenance Companion) saw on the rest of the
   * machine during this session — orchestrated evidence from a second surface.
   */
  ambient?: {
    source: "companion";
    aiSeconds: number;
    creationSeconds: number;
    otherSeconds: number;
    aiCopiedChars: number;
  };
  /**
   * The *shape* of AI interaction under deep observation (opt-in): prompt
   * intents are classified locally on the page — categories and sizes only,
   * never the text. Separates "asked the AI questions" from "had it write".
   */
  aiInteraction?: {
    askPrompts: number;
    generatePrompts: number;
    refinePrompts: number;
    promptChars: number;
    /** Chars of the creator's own text pasted INTO AI tools (refinement use). */
    pastedIntoAiChars: number;
    /** Copies out of AI sites that reappeared as pastes into creation tools
     * (size+time matched) — AI text confirmed entering the work. */
    aiTextIntoWork: number;
  };
  /** Which observation surfaces produced this evidence (consent tier). */
  sensors?: string[];
}

export type AttestationGrade = "A" | "B" | "C";

export const GRADE_META: Record<AttestationGrade, { label: string; description: string }> = {
  A: {
    label: "Grade A",
    description: "Continuously and deeply observed — ≥90% witnessed under full transparency",
  },
  B: {
    label: "Grade B",
    description: "Partially observed, or observed without deep transparency — gaps scored 50/50",
  },
  C: { label: "Grade C", description: "Declaration only — little or no observation" },
};

export interface Manifest {
  version: 1;
  work: {
    title: string;
    kind: string;
    /** base64url SHA-256 of the work's content. */
    contentHash: string;
    /** Length of the sealed content — lets verifiers judge whether the
     * observed evidence plausibly accounts for the artifact. */
    contentChars?: number;
    createdAt: string;
  };
  phases: PhaseDeclarations;
  evidence?: Evidence;
}

export const TIERS = [
  { id: "handmade", label: "Handmade", min: 95 },
  { id: "human-led", label: "Human-led", min: 75 },
  { id: "collaborative", label: "Collaborative", min: 40 },
  { id: "ai-led", label: "AI-led", min: 10 },
  { id: "ai-made", label: "AI-made", min: 0 },
] as const;

export type TierId = (typeof TIERS)[number]["id"];

export interface Score {
  /** 0–100, rounded. human + ai = 100. */
  human: number;
  ai: number;
  tier: TierId;
  /** Per-phase share of the AI total, in normalized weight points. */
  phaseBreakdown: Record<
    PhaseId,
    { weight: number; level: AiLevel; aiPoints: number; applicable: boolean }
  >;
}

/** The score as sealed: declaration adjusted by observation coverage. */
export interface SealedScore {
  /** 0–100 trust-adjusted human share. human + ai = 100. */
  human: number;
  ai: number;
  tier: TierId;
  /** What the phase ledger alone computes, before the coverage adjustment. */
  declaredHuman: number;
  /** 0–1 fraction of the session the tracker witnessed. */
  coverageRatio: number;
  grade: AttestationGrade;
}

export type SignatureAlg = "Ed25519" | "ES256";

export interface CertificatePayload {
  manifest: Manifest;
  score: SealedScore;
  issued: {
    at: string;
    alg: SignatureAlg;
    /** base64url raw/spki public key of the creator. */
    publicKey: string;
  };
}

export type VerifyFailure =
  | "malformed"
  | "unsupported-version"
  | "bad-signature"
  | "score-mismatch"
  | "content-mismatch";

export type VerifyResult =
  | { ok: true; payload: CertificatePayload; keyFingerprint: string }
  | { ok: false; reason: VerifyFailure; detail: string };
