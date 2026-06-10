"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  verifyCertificate,
  type VerifyFailure,
  type VerifyResult,
} from "@/lib/provenance";
import { CertificateView } from "@/components/CertificateView";

const FAILURE_TITLES: Record<VerifyFailure, string> = {
  malformed: "Not a certificate",
  "unsupported-version": "Unsupported format",
  "bad-signature": "Seal broken",
  "score-mismatch": "Score forged",
  "content-mismatch": "Content altered",
};

const GRADE_ORDER = { A: 0, B: 1, C: 2 } as const;

/** Roll up a multi-part work: weighted by part size, graded by the worst part. */
function rollUp(results: VerifyResult[]) {
  const ok = results.filter((r) => r.ok);
  let weightSum = 0;
  let humanSum = 0;
  let worst: "A" | "B" | "C" = "A";
  for (const r of ok) {
    if (!r.ok) continue;
    const w = r.payload.manifest.work.contentChars || 1;
    weightSum += w;
    humanSum += w * r.payload.score.human;
    if (GRADE_ORDER[r.payload.score.grade] > GRADE_ORDER[worst]) worst = r.payload.score.grade;
  }
  return {
    parts: results.length,
    valid: ok.length,
    human: weightSum > 0 ? Math.round(humanSum / weightSum) : 0,
    grade: ok.length === results.length ? worst : ("C" as const),
  };
}

export function VerifyClient() {
  const params = useSearchParams();
  const initial = params.get("c") ?? "";

  const [token, setToken] = useState(initial);
  const [checkContent, setCheckContent] = useState(false);
  const [content, setContent] = useState("");
  const [results, setResults] = useState<VerifyResult[] | null>(null);
  const [checking, setChecking] = useState(false);

  async function run(input: string, body?: string) {
    // One token verifies a single work; several (whitespace-separated) verify
    // a multi-part work — e.g. a deck with one seal per slide.
    const tokens = input.split(/\s+/).filter((t) => t.length > 0);
    if (tokens.length === 0) {
      setResults(null);
      return;
    }
    setChecking(true);
    try {
      setResults(
        await Promise.all(
          tokens.map((t) => verifyCertificate(t, tokens.length === 1 ? body : undefined)),
        ),
      );
    } finally {
      setChecking(false);
    }
  }

  // Arriving via a shared link verifies immediately.
  useEffect(() => {
    if (initial) void run(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  return (
    <div>
      <div className="rise rise-2 border-2 border-ink bg-paper-raised p-5 shadow-[5px_5px_0_var(--paper-deep)]">
        <label className="doc-label" htmlFor="token">
          Certificate token
        </label>
        <textarea
          id="token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Paste a PRV1.… token — or several, one per line, to verify a multi-part work (a deck with one seal per slide, a thread, a series)"
          spellCheck={false}
          rows={4}
          className="mt-2 w-full resize-y border border-line-strong bg-paper p-3 font-mono text-xs leading-relaxed outline-none placeholder:text-ink-faint focus:border-human"
        />

        <div className="mt-3">
          <button
            type="button"
            onClick={() => setCheckContent((v) => !v)}
            className="doc-label text-[10px] underline decoration-line-strong underline-offset-2 hover:text-human"
          >
            {checkContent ? "− skip content check" : "+ also check the content itself"}
          </button>
          {checkContent && (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Paste the exact content you received. It will be hashed and compared with the sealed fingerprint."
              spellCheck={false}
              rows={5}
              className="mt-2 w-full resize-y border border-line-strong bg-paper p-3 text-sm leading-relaxed outline-none placeholder:text-ink-faint focus:border-human"
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => run(token, checkContent ? content : undefined)}
          disabled={!token.trim() || checking}
          className="mt-4 bg-ink px-6 py-2.5 font-display text-base font-semibold text-paper transition-colors hover:bg-human disabled:cursor-not-allowed disabled:opacity-40"
        >
          {checking ? "Checking…" : "Verify"}
        </button>
      </div>

      {results && results.length > 1 && (
        <div className="rise mt-8 border-2 border-ink bg-paper-raised p-5">
          {(() => {
            const r = rollUp(results);
            return (
              <>
                <p className="doc-label">Multi-part work · roll-up</p>
                <p className="font-display mt-1 text-3xl font-semibold">
                  {r.human}% human{" "}
                  <span className="text-lg text-ink-soft">
                    · Grade {r.grade} · {r.valid}/{r.parts} parts valid
                  </span>
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  Score weighted by part size; grade set by the weakest part
                  {r.valid < r.parts && " — invalid parts force Grade C"}.
                </p>
              </>
            );
          })()}
        </div>
      )}

      {results?.map((result, i) => (
        <div key={i}>
          {!result.ok && (
            <div className="rise mt-8">
              <div className="seal-stamp mx-auto mb-5 w-fit" style={{ transform: "rotate(-8deg)" }}>
                <span className="border-[3px] border-human px-5 py-1.5 font-display text-2xl font-bold uppercase tracking-[0.2em] text-human">
                  {FAILURE_TITLES[result.reason]}
                </span>
              </div>
              <div className="border-2 border-human bg-paper-raised p-6">
                {results.length > 1 && <p className="doc-label mb-1">Part {i + 1}</p>}
                <p className="text-sm leading-relaxed text-ink">{result.detail}</p>
                <p className="mt-3 font-mono text-[11px] text-ink-faint">
                  FAILURE CODE: {result.reason.toUpperCase()}
                </p>
              </div>
            </div>
          )}

          {result.ok && (
            <div className="rise mt-8">
              {results.length > 1 && (
                <p className="doc-label mb-2">
                  Part {i + 1} of {results.length}
                </p>
              )}
              <CertificateView
                payload={result.payload}
                keyFingerprint={result.keyFingerprint}
                contentVerified={results.length === 1 && checkContent ? true : undefined}
              />
            </div>
          )}
        </div>
      ))}

      {results?.length === 1 && results[0].ok && (
        <p className="mt-4 text-center text-xs leading-relaxed text-ink-faint">
          A valid seal proves the record is exactly what key {results[0].keyFingerprint} sealed —
          unaltered score, ledger and evidence. It does not by itself prove who holds that key,
          or that the declarations are true; the evidence panel exists so you can judge them.
        </p>
      )}
    </div>
  );
}
