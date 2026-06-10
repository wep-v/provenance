import { describe, expect, it } from "vitest";
import { computeScore, defaultPhases } from "../score";
import type { PhaseDeclarations } from "../types";

function phases(
  overrides: Partial<Record<keyof PhaseDeclarations, Partial<PhaseDeclarations[keyof PhaseDeclarations]>>> = {},
): PhaseDeclarations {
  const base = defaultPhases();
  for (const [id, patch] of Object.entries(overrides)) {
    Object.assign(base[id as keyof PhaseDeclarations], patch);
  }
  return base;
}

describe("computeScore", () => {
  it("scores all-human work as 100% human, Handmade", () => {
    const s = computeScore(phases());
    expect(s.human).toBe(100);
    expect(s.ai).toBe(0);
    expect(s.tier).toBe("handmade");
  });

  it("scores fully autonomous AI work as 0% human, AI-made", () => {
    const s = computeScore(
      phases({
        conception: { level: 4 },
        research: { level: 4 },
        drafting: { level: 4 },
        refinement: { level: 4 },
        production: { level: 4 },
      }),
    );
    expect(s.human).toBe(0);
    expect(s.ai).toBe(100);
    expect(s.tier).toBe("ai-made");
  });

  it("weights drafting (40) heavier than research (10)", () => {
    const draftingAi = computeScore(phases({ drafting: { level: 4 } }));
    const researchAi = computeScore(phases({ research: { level: 4 } }));
    expect(draftingAi.human).toBe(60);
    expect(researchAi.human).toBe(90);
  });

  it("interpolates levels linearly: delegated drafting costs 3/4 of its weight", () => {
    const s = computeScore(phases({ drafting: { level: 3 } }));
    expect(s.human).toBe(70); // 100 − 40·(3/4)
  });

  it("redistributes weight from non-applicable phases", () => {
    // Only drafting applicable → it carries all 100 points.
    const s = computeScore(
      phases({
        conception: { applicable: false },
        research: { applicable: false },
        refinement: { applicable: false },
        production: { applicable: false },
        drafting: { level: 2 },
      }),
    );
    expect(s.human).toBe(50); // 100 − 100·(2/4)
    expect(s.phaseBreakdown.drafting.weight).toBe(100);
    expect(s.phaseBreakdown.research.weight).toBe(0);
  });

  it("throws if no phase is applicable", () => {
    expect(() =>
      computeScore(
        phases({
          conception: { applicable: false },
          research: { applicable: false },
          drafting: { applicable: false },
          refinement: { applicable: false },
          production: { applicable: false },
        }),
      ),
    ).toThrow();
  });

  it("human + ai always sum to 100", () => {
    const s = computeScore(
      phases({ conception: { level: 1 }, drafting: { level: 3 }, research: { level: 2 } }),
    );
    expect(s.human + s.ai).toBe(100);
  });

  it("maps tier boundaries correctly", () => {
    // research level 1 → 100 − 10/4 = 97.5 → rounds to 98 → handmade
    expect(computeScore(phases({ research: { level: 1 } })).tier).toBe("handmade");
    // drafting level 2 → 80 → human-led
    expect(computeScore(phases({ drafting: { level: 2 } })).tier).toBe("human-led");
    // drafting 4, refinement 4 → 40 → collaborative (inclusive lower bound)
    expect(
      computeScore(phases({ drafting: { level: 4 }, refinement: { level: 4 } })).tier,
    ).toBe("collaborative");
    // everything but production at 4 → 10 → ai-led
    expect(
      computeScore(
        phases({
          conception: { level: 4 },
          research: { level: 4 },
          drafting: { level: 4 },
          refinement: { level: 4 },
        }),
      ).tier,
    ).toBe("ai-led");
  });
});
