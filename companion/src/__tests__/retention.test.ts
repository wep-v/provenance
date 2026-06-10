import { describe, expect, it } from "vitest";
import { addCopy, addPrompt, emptyLedger, summarize } from "../ledger";
import {
  adaptiveHorizonDays,
  MAX_HORIZON_DAYS,
  MIN_HORIZON_DAYS,
  pruneLedger,
} from "../retention";

const DAY = 86_400_000;
const NOW = Date.parse("2026-06-10T00:00:00Z");
const iso = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString();

function busyLedger() {
  let l = emptyLedger(iso(120));
  l = addCopy(l, { source: "ai", app: "ChatGPT", chars: 800, at: iso(100) }); // old, sealed
  l = addCopy(l, { source: "creation", app: "Pages", chars: 200, at: iso(100) }); // old, sealed
  l = addPrompt(l, { intent: "generate", chars: 50, at: iso(99) }); // old, sealed
  l = addCopy(l, { source: "ai", app: "Claude", chars: 300, at: iso(2) }); // recent
  l = addPrompt(l, { intent: "ask", chars: 40, at: iso(1) }); // recent
  return l;
}

describe("adaptiveHorizonDays", () => {
  it("defaults to the minimum with no history", () => {
    expect(adaptiveHorizonDays([])).toBe(MIN_HORIZON_DAYS);
  });

  it("scales to 2x the longest project span", () => {
    const stamps = [
      { at: iso(0), sessionStartedAt: iso(45) }, // a 45-day project
      { at: iso(10), sessionStartedAt: iso(12) }, // a 2-day project
    ];
    expect(adaptiveHorizonDays(stamps)).toBe(90);
  });

  it("clamps short-cycle users to the minimum and long ones to the cap", () => {
    expect(adaptiveHorizonDays([{ at: iso(0), sessionStartedAt: iso(2) }])).toBe(MIN_HORIZON_DAYS);
    expect(adaptiveHorizonDays([{ at: iso(0), sessionStartedAt: iso(400) }])).toBe(MAX_HORIZON_DAYS);
  });
});

describe("pruneLedger", () => {
  it("never deletes anything when no work has been sealed", () => {
    const l = busyLedger();
    const pruned = pruneLedger(l, NOW, null, 14);
    expect(pruned.copies.length).toBe(l.copies.length);
    expect(pruned.prompts.length).toBe(l.prompts.length);
  });

  it("folds old sealed detail into aggregates; totals stay truthful", () => {
    const l = busyLedger();
    const before = summarize(l);
    const pruned = pruneLedger(l, NOW, iso(50) /* sealed 50 days ago */, 14);

    // Old events (100 days) are behind the seal AND past the horizon → folded.
    expect(pruned.copies.map((c) => c.app)).toEqual(["Claude"]);
    expect(pruned.prompts.length).toBe(1);
    expect(pruned.folded?.aiCopiedChars).toBe(800);
    expect(pruned.folded?.generatePrompts).toBe(1);

    // The evidence totals are identical before and after pruning.
    const after = summarize(pruned);
    expect(after.aiCopiedChars).toBe(before.aiCopiedChars);
    expect(after.askPrompts).toBe(before.askPrompts);
    expect(after.generatePrompts).toBe(before.generatePrompts);
    expect(after.humanCopiedChars).toBe(before.humanCopiedChars);
  });

  it("keeps detail newer than the last seal even when older than the horizon", () => {
    let l = emptyLedger(iso(60));
    l = addCopy(l, { source: "ai", app: "ChatGPT", chars: 500, at: iso(40) });
    // Last seal was 50 days ago; the 40-day-old copy belongs to UNSEALED work.
    const pruned = pruneLedger(l, NOW, iso(50), 14);
    expect(pruned.copies.length).toBe(1);
  });

  it("keeps detail inside the horizon even when behind the last seal", () => {
    let l = emptyLedger(iso(20));
    l = addCopy(l, { source: "ai", app: "ChatGPT", chars: 500, at: iso(5) });
    const pruned = pruneLedger(l, NOW, iso(1) /* sealed yesterday */, 14);
    expect(pruned.copies.length).toBe(1); // only 5 days old — inside horizon
  });
});
