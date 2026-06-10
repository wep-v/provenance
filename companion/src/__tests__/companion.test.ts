import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { categorize, isBrowser } from "../registry";
import { addCopy, addObserved, addTime, addUnobserved, emptyLedger, summarize } from "../ledger";
import { inferPhases, toEvidence } from "../inference";
import { computeScore, computeSealedScore } from "../../../lib/provenance";

const require = createRequire(import.meta.url);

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
  it("recognizes browsers", () => {
    expect(isBrowser("Safari")).toBe(true);
    expect(isBrowser("Google Chrome")).toBe(true);
    expect(isBrowser("Brave Browser")).toBe(true);
    expect(isBrowser("Keynote")).toBe(false);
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

  it("tracks observed vs unobserved time independently of activity", () => {
    let l = emptyLedger("t");
    l = addObserved(l, 100);
    l = addUnobserved(l, 300); // companion was quit mid-session
    const s = summarize(l);
    expect(s.observedSeconds).toBe(100);
    expect(s.unobservedSeconds).toBe(300);
  });

  it("a closed-tracker session collapses toward 50/50 in the sealed score", () => {
    let l = emptyLedger("2026-06-09T00:00:00Z");
    l = addObserved(l, 60);
    l = addTime(l, "creation", 60);
    l = addUnobserved(l, 540); // 9 minutes hidden from the tracker
    const summary = summarize(l);
    const phases = inferPhases(summary); // all-zero: looks 100% human
    const sealed = computeSealedScore(phases, toEvidence(l, summary));
    expect(sealed.declaredHuman).toBe(100);
    expect(sealed.coverageRatio).toBe(0.1);
    expect(sealed.human).toBe(55); // 0.1·100 + 0.9·50
    expect(sealed.grade).toBe("C");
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
      observedSeconds: 600,
      unobservedSeconds: 0,
      askPrompts: 0,
      generatePrompts: 0,
      refinePrompts: 0,
      promptChars: 0,
      pastedIntoAiChars: 0,
      aiTextIntoWork: 0,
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

  it("AI time alone NEVER moves drafting — research-heavy use is research", () => {
    // The same hour on Claude reading vs. generating must not look alike:
    // without text flow or generation intent, time is research, not drafting.
    const phases = inferPhases(summaryWith({ aiTimeShare: 0.4, aiSeconds: 240 }));
    expect(phases.drafting.level).toBe(0);
    expect(phases.research.level).toBe(2);
  });

  it("light AI time reads as research consultation only", () => {
    const phases = inferPhases(summaryWith({ aiTimeShare: 0.1, aiSeconds: 60 }));
    expect(phases.drafting.level).toBe(0);
    expect(phases.research.level).toBe(1);
  });

  it("asking-shaped prompts move research, not drafting", () => {
    const phases = inferPhases(summaryWith({ askPrompts: 6, promptChars: 800 }));
    expect(phases.research.level).toBe(2);
    expect(phases.drafting.level).toBe(0);
  });

  it("generation-shaped prompts move drafting even before any copy-out", () => {
    const phases = inferPhases(summaryWith({ generatePrompts: 2, promptChars: 150 }));
    expect(phases.drafting.level).toBe(2);
  });

  it("a confirmed AI-text-into-work correlation reads as delegated drafting", () => {
    const phases = inferPhases(summaryWith({ aiTextIntoWork: 1, aiCopiedChars: 900 }));
    expect(phases.drafting.level).toBe(3);
  });

  it("pasting one's own text into the AI reads as refinement", () => {
    const phases = inferPhases(summaryWith({ pastedIntoAiChars: 600, refinePrompts: 1 }));
    expect(phases.refinement.level).toBe(2);
    expect(phases.drafting.level).toBe(0);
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
  it("maps ledger into PRV1 evidence with per-copy assists and coverage", () => {
    let l = emptyLedger("2026-06-09T00:00:00Z");
    l = addTime(l, "ai", 100);
    l = addTime(l, "creation", 300);
    l = addObserved(l, 400);
    l = addUnobserved(l, 80);
    l = addCopy(l, { source: "ai", app: "ChatGPT", chars: 900, at: "t1" });
    l = addCopy(l, { source: "creation", app: "Pages", chars: 50, at: "t2" });
    const ev = toEvidence(l, summarize(l));
    expect(ev.activeSeconds).toBe(400);
    expect(ev.pastedChars).toBe(900);
    expect(ev.typedChars).toBe(50);
    expect(ev.aiAssists).toEqual([{ phase: "drafting", kind: "copy:ChatGPT", at: "t1" }]);
    expect(ev.coverage).toEqual({
      startedAt: "2026-06-09T00:00:00Z",
      observedSeconds: 400,
      unobservedSeconds: 80,
    });
    expect(ev.sensors).toEqual(["companion"]);
    expect(ev.aiInteraction).toBeUndefined(); // no deep signals observed
  });

  it("includes the interaction shape and sensors when deep signals exist", () => {
    let l = emptyLedger("t");
    l = addObserved(l, 100);
    l = { ...l, pastedIntoAiChars: 300, aiTextIntoWork: [{ chars: 900, at: "t1" }] };
    l.prompts = [
      { intent: "ask", chars: 60, at: "t0" },
      { intent: "generate", chars: 40, at: "t1" },
    ];
    const ev = toEvidence(l, summarize(l), ["companion", "extension", "extension.deep"]);
    expect(ev.sensors).toEqual(["companion", "extension", "extension.deep"]);
    expect(ev.aiInteraction).toEqual({
      askPrompts: 1,
      generatePrompts: 1,
      refinePrompts: 0,
      promptChars: 100,
      pastedIntoAiChars: 300,
      aiTextIntoWork: 1,
    });
  });
});

describe("extension site classifier", () => {
  const { classifySite } = require("../../../extension/classifier.js");

  it("classifies AI sites including subdomains", () => {
    expect(classifySite("chatgpt.com")).toBe("ai");
    expect(classifySite("claude.ai")).toBe("ai");
    expect(classifySite("www.perplexity.ai")).toBe("ai");
    expect(classifySite("gemini.google.com")).toBe("ai");
  });

  it("classifies creation sites", () => {
    expect(classifySite("docs.google.com")).toBe("creation");
    expect(classifySite("mail.google.com")).toBe("creation");
    expect(classifySite("www.notion.so")).toBe("creation");
  });

  it("does not over-match parent or unrelated domains", () => {
    expect(classifySite("google.com")).toBe(null);
    expect(classifySite("notchatgpt.com.evil.com")).toBe(null);
    expect(classifySite("example.com")).toBe(null);
    expect(classifySite("")).toBe(null);
  });
});
