import { describe, expect, it } from "vitest";
import { computeSealedScore, defaultPhases } from "../score";
import type { Evidence } from "../types";

function evidence(observed: number, unobserved: number, sensors: string[] = ["studio"]): Evidence {
  return {
    typedChars: 100,
    pastedChars: 0,
    pasteEvents: 0,
    activeSeconds: observed,
    aiAssists: [],
    coverage: { startedAt: "2026-06-09T00:00:00Z", observedSeconds: observed, unobservedSeconds: unobserved },
    sensors,
  };
}

describe("computeSealedScore — coverage adjustment", () => {
  it("full coverage keeps the declared score and earns Grade A", () => {
    const s = computeSealedScore(defaultPhases(), evidence(600, 0));
    expect(s.declaredHuman).toBe(100);
    expect(s.human).toBe(100);
    expect(s.coverageRatio).toBe(1);
    expect(s.grade).toBe("A");
    expect(s.tier).toBe("handmade");
  });

  it("unobserved time is scored 50/50: half-observed 100%-declared work scores 75", () => {
    const s = computeSealedScore(defaultPhases(), evidence(300, 300));
    expect(s.human).toBe(75); // 0.5·100 + 0.5·50
    expect(s.grade).toBe("B");
  });

  it("a declaration with no observation at all collapses to 50, Grade C", () => {
    const s = computeSealedScore(defaultPhases(), evidence(0, 600));
    expect(s.human).toBe(50);
    expect(s.grade).toBe("C");
  });

  it("missing coverage block means declaration-only: 50, Grade C", () => {
    const ev = evidence(600, 0);
    delete ev.coverage;
    const s = computeSealedScore(defaultPhases(), ev);
    expect(s.human).toBe(50);
    expect(s.grade).toBe("C");
    expect(computeSealedScore(defaultPhases(), undefined).grade).toBe("C");
  });

  it("the pull toward 50 works in both directions (low declared scores rise)", () => {
    const phases = defaultPhases();
    for (const id of Object.keys(phases) as (keyof typeof phases)[]) phases[id].level = 4;
    const s = computeSealedScore(phases, evidence(300, 300));
    expect(s.declaredHuman).toBe(0);
    expect(s.human).toBe(25); // 0.5·0 + 0.5·50
  });

  it("grade thresholds: ≥0.9 A, ≥0.3 B, below C", () => {
    expect(computeSealedScore(defaultPhases(), evidence(90, 10)).grade).toBe("A");
    expect(computeSealedScore(defaultPhases(), evidence(89, 11)).grade).toBe("B");
    expect(computeSealedScore(defaultPhases(), evidence(30, 70)).grade).toBe("B");
    expect(computeSealedScore(defaultPhases(), evidence(29, 71)).grade).toBe("C");
  });

  it("tier follows the adjusted score, not the declared one", () => {
    const s = computeSealedScore(defaultPhases(), evidence(300, 300));
    expect(s.tier).toBe("human-led"); // 75, despite declared handmade
  });

  it("more unobserved time never improves trust in a high declaration", () => {
    const a = computeSealedScore(defaultPhases(), evidence(500, 100)).human;
    const b = computeSealedScore(defaultPhases(), evidence(500, 400)).human;
    expect(b).toBeLessThan(a);
  });

  it("transparency caps the grade: standard observation tops out at B", () => {
    // Perfect coverage, but companion-only (no deep sensor) → B, not A.
    const s = computeSealedScore(defaultPhases(), evidence(600, 0, ["companion"]));
    expect(s.grade).toBe("B");
    expect(s.human).toBe(100); // the score itself is not punished — only the grade
  });

  it("companion + deep extension unlocks Grade A", () => {
    const s = computeSealedScore(
      defaultPhases(),
      evidence(600, 0, ["companion", "extension", "extension.deep"]),
    );
    expect(s.grade).toBe("A");
  });

  it("the extension alone never unlocks Grade A — it can't vouch for the machine", () => {
    // Another browser, or another window without the extension, could be
    // doing the AI work. Deep trust needs the machine-level observer too.
    const s = computeSealedScore(defaultPhases(), evidence(600, 0, ["extension.deep"]));
    expect(s.grade).toBe("B");
  });

  it("no sensors means Grade C regardless of claimed coverage", () => {
    const s = computeSealedScore(defaultPhases(), evidence(600, 0, []));
    expect(s.grade).toBe("C");
  });

  it("the cap never upgrades: poor coverage stays B even with deep sensors", () => {
    const s = computeSealedScore(defaultPhases(), evidence(300, 300, ["studio"]));
    expect(s.grade).toBe("B");
  });
});
