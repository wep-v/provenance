import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "The PRV1 format — Provenance",
  description:
    "Complete specification of the PRV1 certificate token, so anyone can build an independent verifier.",
};

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Token structure",
    body: (
      <>
        <pre className="overflow-x-auto border border-line-strong bg-paper-raised p-4 font-mono text-xs leading-relaxed">
          {`PRV1.<payload>.<signature>

payload   = base64url( canonical-JSON of CertificatePayload )
signature = base64url( sign(privateKey, payload bytes) )
alg       = Ed25519 (preferred) or ECDSA P-256/SHA-256 ("ES256")`}
        </pre>
        <p className="mt-3">
          Canonical JSON: object keys sorted recursively, arrays in order, no whitespace,
          <code className="mx-1 font-mono text-xs">undefined</code> members omitted. The
          signature covers the exact payload bytes — re-serialization must reproduce them.
        </p>
      </>
    ),
  },
  {
    title: "CertificatePayload",
    body: (
      <pre className="overflow-x-auto border border-line-strong bg-paper-raised p-4 font-mono text-xs leading-relaxed">
        {`{
  manifest: {
    version: 1,
    work: { title, kind, contentHash,        // base64url SHA-256 of content
            contentChars?, createdAt },
    phases: {                                 // five phases, each:
      conception | research | drafting |      //   level: 0..4 (None, Consulted,
      refinement | production : {             //     Collaborated, Delegated, Autonomous)
        level, applicable, notes?, tools? }   //   applicable: false redistributes weight
    },
    evidence?: {
      typedChars, pastedChars, pasteEvents, activeSeconds,
      aiAssists: [{ phase, kind, at }],
      coverage?: { startedAt, observedSeconds, unobservedSeconds },
      typing?:   { samples, medianGapMs, burstiness,
                   longPausesPer100, backspaceRatio, verdict },
      ambient?:  { source, aiSeconds, creationSeconds,
                   otherSeconds, aiCopiedChars },
      aiInteraction?: { askPrompts, generatePrompts, refinePrompts,
                        promptChars, pastedIntoAiChars, aiTextIntoWork },
      sensors?:  ["studio" | "companion" | "extension" | "extension.deep", ...]
    }
  },
  score: { human, ai, tier, declaredHuman, coverageRatio, grade },
  issued: { at, alg, publicKey }              // base64url raw (Ed25519) / spki (ES256)
}`}
      </pre>
    ),
  },
  {
    title: "Score recomputation (mandatory)",
    body: (
      <>
        <p>
          A verifier MUST recompute the score from the manifest and reject the certificate
          if any field of <code className="font-mono text-xs">score</code> differs. The
          declared score uses phase weights 20/10/40/20/10 (conception/research/drafting/
          refinement/production), renormalized over applicable phases:
        </p>
        <pre className="mt-3 overflow-x-auto border border-line-strong bg-paper-raised p-4 font-mono text-xs leading-relaxed">
          {`declared = 100 − round( Σ weightᵢ · levelᵢ/4 )
ratio    = observedSeconds / (observedSeconds + unobservedSeconds)   // 0 if no coverage
human    = round( ratio·declared + (1−ratio)·50 )                    // unobserved = 50/50
grade    = A if coverage && ratio ≥ 0.9
           B if coverage && ratio ≥ 0.3
           C otherwise
// then the transparency cap, from sensors[]:
//   deep observation ("studio" or "extension.deep") — A reachable
//   standard sensors only                           — capped at B
//   no sensors                                      — C`}
        </pre>
        <p className="mt-3">
          Tiers by adjusted human share: 95–100 Handmade · 75–94 Human-led · 40–74
          Collaborative · 10–39 AI-led · 0–9 AI-made.
        </p>
      </>
    ),
  },
  {
    title: "Verification procedure",
    body: (
      <ol className="list-decimal space-y-2 pl-5">
        <li>Split on “.”; require 3 parts and prefix PRV1; base64url-decode.</li>
        <li>Import <code className="font-mono text-xs">issued.publicKey</code>; verify the signature over the payload bytes.</li>
        <li>Recompute the full score object from the manifest (above); reject on any mismatch.</li>
        <li>If the content is available: SHA-256 it and compare with <code className="font-mono text-xs">work.contentHash</code>.</li>
        <li>
          Judge the evidence: coverage gaps, typing-rhythm verdict, ambient AI activity, and
          witnessed-text share (<code className="font-mono text-xs">(typedChars+pastedChars)/contentChars</code>) are
          the signals a reader weighs against the declarations.
        </li>
      </ol>
    ),
  },
  {
    title: "Trust model",
    body: (
      <p>
        A valid PRV1 token proves integrity (nothing altered since sealing), score honesty
        (the number follows from the sealed declarations and coverage — it cannot be
        inflated), and content binding. It does not prove who holds the key, nor that
        declarations are true — that is why evidence ships inside the seal and why
        unobserved time costs score and grade. Key-identity attestation (a registry or
        zero-knowledge layer) composes on top of this format without changing it.
      </p>
    ),
  },
];

export default function FormatPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <p className="doc-label rise rise-1">Specification</p>
        <h1 className="rise rise-1 font-display mt-2 text-4xl font-semibold tracking-tight">
          The PRV1 format.
        </h1>
        <p className="rise rise-2 mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
          Certificates are self-contained and verify offline. Don&rsquo;t trust this site —
          build your own verifier from this page. If two implementations disagree, the bytes
          win.
        </p>
        <div className="mt-10 space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.title} className="ledger-rule pt-5">
              <h2 className="font-display text-2xl font-semibold">{s.title}</h2>
              <div className="mt-3 text-sm leading-relaxed text-ink-soft">{s.body}</div>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
