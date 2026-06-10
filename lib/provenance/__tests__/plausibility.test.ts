import { describe, expect, it } from "vitest";
import { observedAuthorshipRatio } from "../plausibility";
import { defaultPhases } from "../score";
import type { Manifest } from "../types";

function manifest(contentChars: number | undefined, typed: number, pasted: number): Manifest {
  return {
    version: 1,
    work: { title: "t", kind: "email", contentHash: "x", contentChars, createdAt: "t" },
    phases: defaultPhases(),
    evidence: {
      typedChars: typed,
      pastedChars: pasted,
      pasteEvents: 0,
      activeSeconds: 60,
      aiAssists: [],
    },
  };
}

describe("observedAuthorshipRatio", () => {
  it("computes witnessed share of the artifact", () => {
    expect(observedAuthorshipRatio(manifest(1000, 400, 100))).toBe(0.5);
  });

  it("caps at 1 when more was witnessed than survives (edits/deletions)", () => {
    expect(observedAuthorshipRatio(manifest(500, 900, 0))).toBe(1);
  });

  it("flags the stamp-someone-elses-work case as near zero", () => {
    expect(observedAuthorshipRatio(manifest(5000, 30, 0))).toBe(0.006);
  });

  it("returns null without contentChars or evidence", () => {
    expect(observedAuthorshipRatio(manifest(undefined, 100, 0))).toBe(null);
    const m = manifest(1000, 100, 0);
    delete m.evidence;
    expect(observedAuthorshipRatio(m)).toBe(null);
  });
});
