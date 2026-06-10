import { describe, expect, it } from "vitest";
import { analyzeCadence } from "../cadence";

/** Steady transcription rhythm: tight gaps, no thinking pauses, no corrections. */
function transcriptionGaps(n = 240): number[] {
  const cycle = [110, 130, 150, 120, 140];
  return Array.from({ length: n }, (_, i) => cycle[i % cycle.length]);
}

/** Composition rhythm: bursts with clause-boundary pauses and corrections. */
function compositionGaps(n = 240): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i > 0 && i % 25 === 0) out.push(3000 + (i % 3) * 1500); // thinking pause
    else out.push(80 + ((i * 37) % 170)); // bursty 80–250ms
  }
  return out;
}

describe("analyzeCadence", () => {
  it("flags steady, pause-free, correction-free typing as transcription-like", () => {
    const s = analyzeCadence(transcriptionGaps(), 1);
    expect(s.verdict).toBe("transcription");
    expect(s.longPausesPer100).toBeLessThan(0.8);
    expect(s.backspaceRatio).toBeLessThan(0.02);
  });

  it("recognizes bursty typing with pauses and corrections as composition", () => {
    const gaps = compositionGaps();
    const s = analyzeCadence(gaps, 14);
    expect(s.verdict).toBe("composition");
    expect(s.longPausesPer100).toBeGreaterThanOrEqual(1.5);
  });

  it("returns insufficient below the sample floor", () => {
    expect(analyzeCadence(transcriptionGaps(40), 0).verdict).toBe("insufficient");
    expect(analyzeCadence([], 0).verdict).toBe("insufficient");
  });

  it("steady typing with moderate corrections is mixed, not transcription", () => {
    // Same steady rhythm but with a realistic correction rate.
    const s = analyzeCadence(transcriptionGaps(), 8); // ~3.2% backspaces
    expect(s.verdict).toBe("mixed");
  });

  it("computes a sane median for steady typing", () => {
    const s = analyzeCadence(transcriptionGaps(), 0);
    expect(s.medianGapMs).toBeGreaterThanOrEqual(110);
    expect(s.medianGapMs).toBeLessThanOrEqual(150);
  });

  it("ignores out-of-range gaps (idle returns, instant repeats)", () => {
    const gaps = [...transcriptionGaps(120), 60000, 0, -5];
    const s = analyzeCadence(gaps, 0);
    expect(s.samples).toBe(121); // 60s gap dropped (idle), 0 kept, negative dropped
  });
});
