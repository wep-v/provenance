import type { PhaseId } from "@/lib/provenance";

/**
 * A canned, deterministic stand-in for an LLM so the Studio works with no
 * API key. What matters for the demo is that using it is *recorded* — the
 * assist lands in the evidence ledger and nudges the phase declaration.
 */

export type AssistKind = "brainstorm" | "research" | "draft" | "polish";

export const ASSIST_META: Record<
  AssistKind,
  { label: string; phase: PhaseId; insertsText: boolean }
> = {
  brainstorm: { label: "Brainstorm angles", phase: "conception", insertsText: false },
  research: { label: "Gather context", phase: "research", insertsText: false },
  draft: { label: "Draft it for me", phase: "drafting", insertsText: true },
  polish: { label: "Polish my wording", phase: "refinement", insertsText: true },
};

function seedFrom(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number, salt: number): T {
  return arr[(seed + salt * 7919) % arr.length];
}

export function runAssist(kind: AssistKind, topic: string, currentText: string): string {
  const subject = topic.trim() || "this piece";
  const seed = seedFrom(subject + kind);

  switch (kind) {
    case "brainstorm": {
      const lenses = [
        "what changes for the reader the day after",
        "the smallest version of this that still matters",
        "who disagrees with this, and their strongest point",
        "the concrete moment that made this worth writing",
        "what you'd cut if you had half the space",
        "the question your reader is actually asking",
      ];
      return [
        `Three angles on “${subject}”:`,
        `1. ${pick(lenses, seed, 1)}`,
        `2. ${pick(lenses, seed, 2)}`,
        `3. ${pick(lenses, seed, 3)}`,
      ].join("\n");
    }
    case "research": {
      const moves = [
        "Find one primary source and quote it directly rather than summarizing a summary.",
        "Look for the counter-statistic — the number someone would use to argue the opposite.",
        "Check when this was last true: the most common research failure is stale context.",
        "Name the three people closest to this and what each would correct.",
      ];
      return [
        `Research direction for “${subject}”:`,
        `• ${pick(moves, seed, 1)}`,
        `• ${pick(moves, seed, 2)}`,
      ].join("\n");
    }
    case "draft": {
      return (
        `Here is the short version of ${subject}: it matters because the people ` +
        `reading it have a decision to make, and this gives them what they need to make it. ` +
        `Start with the change, not the background. State what you did, what you found, ` +
        `and what you want from the reader — in that order. Close with the single next step.`
      );
    }
    case "polish": {
      const text = currentText.trim();
      if (!text) return "";
      return text
        .replace(/\s+/g, " ")
        .replace(/\bvery |\breally |\bjust /gi, "")
        .replace(/ ?- ?/g, " — ")
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(" ");
    }
  }
}
