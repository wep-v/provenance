import { describe, expect, it } from "vitest";
import { categorize } from "../registry";
import { addCopy, addTime, emptyLedger, summarize } from "../ledger";
import { inferPhases, toEvidence } from "../inference";
import { computeScore } from "../../../lib/provenance";

describe("registry", () => {
  it("classifies AI tools", () => {
    expect(categorize("ChatGPT")).toBe("ai");
    expect(categorize("Claude")).toBe("ai");
    expect(categorize("Cursor")).toBe("ai");
  });
  it("classifies creation tools", () => {
    expect(categorize("Microsoft Word")).toBe("creation");
    expect(categorize("Keynote")).toBe("creation");
    expect(categorize("Mail")).toBe("creation");
  });
  it("defaults to other", () => {
    expect(categorize("Finder")).toBe("other");
    expect(categorize("")).toBe("other");
  });
});

describe("ledger", () => {
  it("accumulates time and copies", () => {
    let l = emptyLedger("2026-06-09T00:00:00Z");
    l = addTime(l, "ai", 60);
    l = addTime(l, "creation", 120);
    l = addTime(l, "other", 20);
    l = addCopy(l, { source: "ai", app: "Claude", chars: 500, at: "t" });
    l = addCopy(l, { source: "creation", app: "Pages", chars: 80, at: "t" });
    const s = summarize(l);
    expect(s.activeSeconds).toBe(200);
    expect(s.aiTimeShare).toBeCloseTo(0.3);
    expect(s.aiCopiedChars).toBe(500);
    expect(s.humanCopiedChars).toBe(80);
    expect(s.aiCopyEvents).toBe(1);
  });

  it("handles the empty session", () => {
    const s = summarize(emptyLedger("t"));
    expect(s.aiTimeShare).toBe(0);
    expect(s.activeSeconds).toBe(0);
  });
});

describe("inference", () => {
  function summaryWith(patch: Partial<ReturnType<typeof summarize>>) {
    return {
      activeSeconds: 600,
      aiSeconds: 0,
      creationSeconds: 600,
      aiTimeShare: 0,
      aiCopiedChars: 0,
      humanCopiedChars: 0,
      aiCopyEvents: 0,
      ...patch,
    };
  }

  it("pure human session suggests all-zero phases (100% human)", () => {
    const phases = inferPhases(summaryWith({}));
    expect(computeScore(phases).human).toBe(100);
  });

  it("large AI text import suggests delegated drafting", () => {
    const phases = inferPhases(summaryWith({ aiCopiedChars: 1200, aiCopyEvents: 2 }));
    expect(phases.drafting.level).toBe(3);
  });

  it("small AI import suggests collaborated drafting plus refinement touch-up", () => {
    const phases = inferPhases(summaryWith({ aiCopiedChars: 120, aiCopyEvents: 1 }));
    expect(phases.drafting.level).toBe(2);
    expect(phases.refinement.level).toBe(1);
  });

  it("heavy AI time without imports reads as research + drafting collaboration", () => {
    const phases = inferPhases(summaryWith({ aiTimeShare: 0.4, aiSeconds: 240 }));
    expect(phases.drafting.level).toBe(2);
    expect(phases.research.level).toBe(2);
  });

  it("light AI time reads as consultation", () => {
    const phases = inferPhases(summaryWith({ aiTimeShare: 0.1, aiSeconds: 60 }));
    expect(phases.drafting.level).toBe(1);
    expect(phases.research.level).toBe(1);
  });

  it("more AI involvement never raises the human score", () => {
    const light = computeScore(inferPhases(summaryWith({ aiTimeShare: 0.1 }))).human;
    const heavy = computeScore(
      inferPhases(summaryWith({ aiTimeShare: 0.5, aiCopiedChars: 2000 })),
    ).human;
    expect(heavy).toBeLessThan(light);
  });
});

describe("evidence mapping", () => {
  it("maps ledger into PRV1 evidence with per-copy assist records", () => {
    let l = emptyLedger("t");
    l = addTime(l, "ai", 100);
    l = addTime(l, "creation", 300);
    l = addCopy(l, { source: "ai", app: "ChatGPT", chars: 900, at: "t1" });
    l = addCopy(l, { source: "creation", app: "Pages", chars: 50, at: "t2" });
    const ev = toEvidence(l, summarize(l));
    expect(ev.activeSeconds).toBe(400);
    expect(ev.pastedChars).toBe(900);
    expect(ev.typedChars).toBe(50);
    expect(ev.aiAssists).toEqual([{ phase: "drafting", kind: "copy:ChatGPT", at: "t1" }]);
  });
});
