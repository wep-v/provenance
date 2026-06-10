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

export function VerifyClient() {
  const params = useSearchParams();
  const initial = params.get("c") ?? "";

  const [token, setToken] = useState(initial);
  const [checkContent, setCheckContent] = useState(false);
  const [content, setContent] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [checking, setChecking] = useState(false);

  async function run(tok: string, body?: string) {
    if (!tok.trim()) {
      setResult(null);
      return;
    }
    setChecking(true);
    try {
      setResult(await verifyCertificate(tok, body));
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
          placeholder="Paste a PRV1.… token"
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

      {result && !result.ok && (
        <div className="rise mt-8">
          <div className="seal-stamp mx-auto mb-5 w-fit" style={{ transform: "rotate(-8deg)" }}>
            <span className="border-[3px] border-human px-5 py-1.5 font-display text-2xl font-bold uppercase tracking-[0.2em] text-human">
              {FAILURE_TITLES[result.reason]}
            </span>
          </div>
          <div className="border-2 border-human bg-paper-raised p-6">
            <p className="text-sm leading-relaxed text-ink">{result.detail}</p>
            <p className="mt-3 font-mono text-[11px] text-ink-faint">
              FAILURE CODE: {result.reason.toUpperCase()}
            </p>
          </div>
        </div>
      )}

      {result?.ok && (
        <div className="rise mt-8">
          <CertificateView
            payload={result.payload}
            keyFingerprint={result.keyFingerprint}
            contentVerified={checkContent ? true : undefined}
          />
          <p className="mt-4 text-center text-xs leading-relaxed text-ink-faint">
            A valid seal proves the record is exactly what key {result.keyFingerprint} sealed —
            unaltered score, ledger and evidence. It does not by itself prove who holds that key,
            or that the declarations are true; the evidence panel exists so you can judge them.
          </p>
        </div>
      )}
    </div>
  );
}
