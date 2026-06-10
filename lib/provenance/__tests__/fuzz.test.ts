import { describe, expect, it } from "vitest";
import {
  createSigningKeypair,
  defaultPhases,
  hashContent,
  issueCertificate,
  verifyCertificate,
} from "..";

/** Deterministic PRNG so failures reproduce. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

async function makeToken(): Promise<string> {
  const phases = defaultPhases();
  phases.drafting.level = 2;
  const keys = await createSigningKeypair();
  return issueCertificate(
    {
      version: 1,
      work: {
        title: "Fuzz target",
        kind: "email",
        contentHash: await hashContent("fuzz content"),
        contentChars: 12,
        createdAt: "2026-06-09T12:00:00.000Z",
      },
      phases,
      evidence: {
        typedChars: 12,
        pastedChars: 0,
        pasteEvents: 0,
        activeSeconds: 60,
        aiAssists: [],
        coverage: { startedAt: "2026-06-09T11:59:00.000Z", observedSeconds: 60, unobservedSeconds: 0 },
      },
    },
    keys,
  );
}

describe("verifier fuzzing — no mutation of a valid token may verify", () => {
  it("rejects 300 single-character substitutions at random positions", async () => {
    const token = await makeToken();
    const rand = mulberry32(0xc0ffee);
    expect((await verifyCertificate(token)).ok).toBe(true);

    for (let i = 0; i < 300; i++) {
      const pos = 5 + Math.floor(rand() * (token.length - 5)); // keep the PRV1. prefix
      const replacement = B64URL[Math.floor(rand() * B64URL.length)];
      if (token[pos] === replacement || token[pos] === ".") continue;
      const mutated = token.slice(0, pos) + replacement + token.slice(pos + 1);
      const result = await verifyCertificate(mutated);
      expect(result.ok, `mutation at ${pos} (${token[pos]}→${replacement}) must not verify`).toBe(false);
    }
  });

  it("rejects 100 random truncations and extensions", async () => {
    const token = await makeToken();
    const rand = mulberry32(0xdecade);
    for (let i = 0; i < 50; i++) {
      const cut = 6 + Math.floor(rand() * (token.length - 7));
      expect((await verifyCertificate(token.slice(0, cut))).ok).toBe(false);
    }
    for (let i = 0; i < 50; i++) {
      const extra = B64URL[Math.floor(rand() * B64URL.length)];
      expect((await verifyCertificate(token + extra)).ok).toBe(false);
    }
  });

  it("rejects 100 random garbage strings without throwing", async () => {
    const rand = mulberry32(0xbadbed);
    for (let i = 0; i < 100; i++) {
      const len = Math.floor(rand() * 200);
      let s = "";
      for (let j = 0; j < len; j++) s += String.fromCharCode(32 + Math.floor(rand() * 90));
      const result = await verifyCertificate(s);
      expect(result.ok).toBe(false);
    }
  });

  it("rejects part swaps between two valid tokens", async () => {
    const a = await makeToken();
    const b = await makeToken();
    const [, aPayload] = a.split(".");
    const [, , bSig] = b.split(".");
    expect((await verifyCertificate(`PRV1.${aPayload}.${bSig}`)).ok).toBe(false);
  });
});
