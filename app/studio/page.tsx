"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GRADE_META,
  computeSealedScore,
  defaultPhases,
  hashContent,
  issueCertificate,
  verifyCertificate,
  type CertificatePayload,
  type Coverage,
  type Manifest,
  type PhaseDeclarations,
} from "@/lib/provenance";
import QRCode from "qrcode";
import { getOrCreateKeypair } from "@/lib/studio/keys";
import { useCreationTracker } from "@/lib/studio/useCreationTracker";
import { useCompanionLink } from "@/lib/studio/useCompanionLink";
import { ASSIST_META, runAssist, type AssistKind } from "@/lib/studio/assistant";
import { ScoreSeal } from "@/components/ScoreSeal";
import { SplitBar } from "@/components/SplitBar";
import { PhaseLedgerEditor, type HonestyFlag } from "@/components/PhaseLedgerEditor";
import { CertificateView } from "@/components/CertificateView";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

const WORK_KINDS = ["email", "essay", "post", "script", "letter", "other"];

interface Sealed {
  token: string;
  payload: CertificatePayload;
  fingerprint: string;
}

interface SealedPart {
  title: string;
  token: string;
  human: number;
  grade: string;
  chars: number;
}

export default function StudioPage() {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("email");
  const [content, setContent] = useState("");
  const [phases, setPhases] = useState<PhaseDeclarations>(defaultPhases);
  const [assistOutput, setAssistOutput] = useState<{ kind: AssistKind; text: string } | null>(null);
  const [sealed, setSealed] = useState<Sealed | null>(null);
  const [sealing, setSealing] = useState(false);
  const [copied, setCopied] = useState<"token" | "link" | "parts" | null>(null);
  const [parts, setParts] = useState<SealedPart[]>([]);
  const [qr, setQr] = useState<string | null>(null);

  const {
    evidence,
    recordTyped,
    recordPaste,
    recordAssist,
    recordBackspace,
    getTyping,
    resetTracking,
    touch,
  } = useCreationTracker();
  const prevLen = useRef(0);
  const pendingPaste = useRef(false);

  // Orchestration: merge the ambient tracker's view of this machine, if running.
  const { linked: companionLinked, linkedRef, ambient, extensionDeep } = useCompanionLink();

  // Coverage: the Studio witnesses the session while its tab is visible.
  // Time away from the tab is unobserved (scored 50/50) — unless the
  // companion is linked, in which case it vouches for that time.
  const sessionStart = useRef<{ at: number; iso: string } | null>(null);
  if (sessionStart.current === null) {
    sessionStart.current = { at: Date.now(), iso: new Date().toISOString() };
  }
  const [hiddenSeconds, setHiddenSeconds] = useState(0);
  const [vouchedSeconds, setVouchedSeconds] = useState(0);
  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt !== null) {
        const gap = (Date.now() - hiddenAt) / 1000;
        hiddenAt = null;
        if (linkedRef.current) setVouchedSeconds((s) => s + gap);
        else setHiddenSeconds((s) => s + gap);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function currentCoverage(): Coverage {
    // Companion-vouched time stays inside observedSeconds: a second surface
    // witnessed it, so it is not blind time.
    const total = (Date.now() - sessionStart.current!.at) / 1000;
    return {
      startedAt: sessionStart.current!.iso,
      observedSeconds: Math.max(0, Math.round(total - hiddenSeconds)),
      unobservedSeconds: Math.round(hiddenSeconds),
    };
  }

  const score = useMemo(() => {
    try {
      return computeSealedScore(phases, {
        ...evidence,
        coverage: currentCoverage(),
        sensors: ["studio", ...(companionLinked ? ["companion"] : [])],
      });
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phases, evidence, hiddenSeconds, companionLinked]);

  const flags = useMemo<HonestyFlag[]>(() => {
    const out: HonestyFlag[] = [];
    if (evidence.pastedChars > 200 && phases.drafting.applicable && phases.drafting.level === 0) {
      out.push({
        phase: "drafting",
        message: `${evidence.pastedChars.toLocaleString()} characters arrived by paste, but Drafting is declared fully human. If they came from an AI tool, raise the level — the paste record ships with the certificate either way.`,
      });
    }
    for (const phase of ["conception", "research", "drafting", "refinement"] as const) {
      const assists = evidence.aiAssists.filter((a) => a.phase === phase).length;
      if (assists > 0 && phases[phase].applicable && phases[phase].level === 0) {
        out.push({
          phase,
          message: `AI assistance was used here ${assists} time${assists > 1 ? "s" : ""}, but the declared level is None. The assist log ships with the certificate.`,
        });
      }
    }
    if (ambient.aiSeconds > 30 || ambient.aiCopiedChars > 0) {
      const target = phases.drafting.level === 0 ? "drafting" : "research";
      if (phases[target].applicable && phases[target].level === 0) {
        out.push({
          phase: target,
          message: `The companion observed ${Math.round(ambient.aiSeconds / 60)}m in AI tools and ${ambient.aiCopiedChars.toLocaleString()} AI-copied characters on this machine during this session, but this phase is declared fully human. The ambient record ships with the certificate.`,
        });
      }
    }
    const typing = getTyping();
    if (
      typing.verdict === "transcription" &&
      evidence.typedChars > 400 &&
      phases.drafting.applicable &&
      phases.drafting.level === 0
    ) {
      out.push({
        phase: "drafting",
        message:
          "Typing rhythm is steady, pause-free and correction-free — it resembles transcribing from another screen rather than composing. The rhythm summary ships with the certificate; verifiers will see it.",
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evidence, phases, ambient]);

  function bumpPhase(phase: keyof PhaseDeclarations, minLevel: 1 | 2 | 3) {
    setPhases((p) =>
      p[phase].level >= minLevel ? p : { ...p, [phase]: { ...p[phase], level: minLevel } },
    );
  }

  function handleChange(next: string) {
    const delta = next.length - prevLen.current;
    if (pendingPaste.current) {
      pendingPaste.current = false;
      touch();
    } else if (delta > 0) {
      recordTyped(delta);
    } else if (delta < 0) {
      recordBackspace();
    } else {
      touch();
    }
    prevLen.current = next.length;
    setContent(next);
  }

  function handlePaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text");
    if (text.length > 0) {
      pendingPaste.current = true;
      recordPaste(text.length);
    }
  }

  function assist(kind: AssistKind) {
    const meta = ASSIST_META[kind];
    const text = runAssist(kind, title || content.slice(0, 80), content);
    recordAssist(meta.phase, kind);
    bumpPhase(meta.phase, 1);
    setAssistOutput({ kind, text });
  }

  function insertAssist() {
    if (!assistOutput) return;
    const meta = ASSIST_META[assistOutput.kind];
    if (assistOutput.kind === "polish") {
      recordPaste(assistOutput.text.length);
      prevLen.current = assistOutput.text.length;
      setContent(assistOutput.text);
      bumpPhase("refinement", 2);
    } else {
      const next = content ? `${content}\n\n${assistOutput.text}` : assistOutput.text;
      recordPaste(assistOutput.text.length);
      prevLen.current = next.length;
      setContent(next);
      bumpPhase(meta.phase, 3);
    }
    setAssistOutput(null);
  }

  async function seal() {
    if (!content.trim() || !score) return;
    setSealing(true);
    try {
      const manifest: Manifest = {
        version: 1,
        work: {
          title: title.trim() || "Untitled work",
          kind,
          contentHash: await hashContent(content),
          contentChars: content.length,
          createdAt: new Date().toISOString(),
        },
        phases,
        evidence: {
          ...evidence,
          coverage: currentCoverage(),
          typing: getTyping(),
          sensors: [
            "studio",
            ...(companionLinked ? ["companion"] : []),
            ...(extensionDeep ? ["extension.deep"] : []),
          ],
          ...(companionLinked ||
          ambient.aiSeconds + ambient.creationSeconds + ambient.otherSeconds > 0
            ? { ambient: { source: "companion" as const, ...ambient } }
            : {}),
        },
      };
      const keys = await getOrCreateKeypair();
      const token = await issueCertificate(manifest, keys);
      const check = await verifyCertificate(token, content);
      if (check.ok) {
        setSealed({ token, payload: check.payload, fingerprint: check.keyFingerprint });
        const url = `${location.origin}/verify?c=${encodeURIComponent(token)}`;
        // QR fits because the token is the URL — scan with a phone to verify there.
        QRCode.toDataURL(url, { margin: 1, scale: 3 })
          .then(setQr)
          .catch(() => setQr(null));
      }
    } finally {
      setSealing(false);
    }
  }

  /** Bank the sealed part and reset every observation surface for the next one. */
  function startNextPart() {
    if (!sealed) return;
    setParts((p) => [
      ...p,
      {
        title: sealed.payload.manifest.work.title,
        token: sealed.token,
        human: sealed.payload.score.human,
        grade: sealed.payload.score.grade,
        chars: sealed.payload.manifest.work.contentChars ?? 0,
      },
    ]);
    setSealed(null);
    setQr(null);
    setTitle("");
    setContent("");
    prevLen.current = 0;
    setPhases(defaultPhases());
    setAssistOutput(null);
    resetTracking();
    sessionStart.current = { at: Date.now(), iso: new Date().toISOString() };
    setHiddenSeconds(0);
    setVouchedSeconds(0);
  }

  const partsLink = () =>
    `/verify?c=${encodeURIComponent(parts.map((p) => p.token).join("\n"))}`;

  async function copy(what: "token" | "link") {
    if (!sealed) return;
    const value =
      what === "token"
        ? sealed.token
        : `${location.origin}/verify?c=${encodeURIComponent(sealed.token)}`;
    await navigator.clipboard.writeText(value);
    setCopied(what);
    setTimeout(() => setCopied(null), 1600);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader active="studio" />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <h1 className="sr-only">Provenance Studio</h1>
        <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
          {/* ------------------------------------------------ the sheet */}
          <section>
            <p className="doc-label rise rise-1">The work</p>
            <input
              value={title}
              onChange={(e) => {
                touch();
                setTitle(e.target.value);
              }}
              placeholder="Title of this work"
              className="rise rise-2 mt-2 w-full border-b border-line-strong bg-transparent pb-2 font-display text-3xl font-semibold outline-none placeholder:text-ink-faint focus:border-human"
            />
            <div className="rise rise-2 mt-3 flex items-center gap-2">
              <span className="doc-label text-[10px]">Kind</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                aria-label="Kind of work"
                className="border border-line-strong bg-paper-raised px-2 py-1 font-mono text-xs outline-none focus:border-human"
              >
                {WORK_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              value={content}
              onChange={(e) => handleChange(e.target.value)}
              onPaste={handlePaste}
              placeholder="Write here. Everything is observed — what you type, what you paste, how long you work. Nothing leaves this page until you seal it."
              spellCheck={false}
              className="rise rise-3 mt-5 min-h-[440px] w-full resize-y border-2 border-ink bg-paper-raised p-6 text-[15px] leading-relaxed shadow-[5px_5px_0_var(--paper-deep)] outline-none placeholder:text-ink-faint focus:border-human"
            />

            {/* Evidence strip */}
            <div className="rise rise-4 mt-4 grid grid-cols-2 gap-px border border-line-strong bg-line-strong sm:grid-cols-4">
              {[
                ["Typed", `${evidence.typedChars.toLocaleString()} ch`],
                ["Pasted", `${evidence.pastedChars.toLocaleString()} ch · ${evidence.pasteEvents}×`],
                ["Active", `${Math.floor(evidence.activeSeconds / 60)}m ${evidence.activeSeconds % 60}s`],
                ["AI assists", String(evidence.aiAssists.length)],
              ].map(([k, v]) => (
                <div key={k} className="bg-paper px-3 py-2">
                  <p className="doc-label text-[9px]">{k}</p>
                  <p className="mt-0.5 font-mono text-sm">{v}</p>
                </div>
              ))}
            </div>

            {/* Assistant */}
            <div className="rise rise-5 mt-6 border border-line-strong bg-paper-raised p-4">
              <div className="flex items-baseline justify-between">
                <p className="doc-label">AI assistant</p>
                <p className="font-mono text-[10px] text-ink-faint">every use is recorded</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(Object.keys(ASSIST_META) as AssistKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => assist(k)}
                    disabled={k === "polish" && !content.trim()}
                    className="border border-machine px-3 py-1.5 font-mono text-xs text-machine-deep transition-colors hover:bg-machine hover:text-paper disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-machine-deep"
                  >
                    {ASSIST_META[k].label}
                  </button>
                ))}
              </div>
              {assistOutput && (
                <div className="mt-3 border-l-2 border-machine bg-paper p-3">
                  <p className="whitespace-pre-wrap text-sm text-ink-soft">{assistOutput.text}</p>
                  {ASSIST_META[assistOutput.kind].insertsText && (
                    <button
                      type="button"
                      onClick={insertAssist}
                      className="mt-2 bg-machine px-3 py-1 font-mono text-xs text-paper hover:bg-machine-deep"
                    >
                      {assistOutput.kind === "polish" ? "Apply to document" : "Insert into document"}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* ------------------------------------------------ the ledger */}
          <aside className="lg:sticky lg:top-8 lg:self-start">
            <div className="rise rise-3 flex flex-col items-center border-2 border-ink bg-paper-raised px-4 pb-4 pt-5 shadow-[5px_5px_0_var(--paper-deep)]">
              {score ? (
                <>
                  <ScoreSeal human={score.human} tier={score.tier} size={168} spin={false} />
                  <div className="mt-3 w-full">
                    <SplitBar human={score.human} height={8} />
                  </div>
                  <p className="mt-2 w-full text-center font-mono text-[10px] text-ink-soft">
                    {GRADE_META[score.grade].label.toUpperCase()} · DECLARED {score.declaredHuman}% ·{" "}
                    {Math.round(score.coverageRatio * 100)}% OBSERVED
                  </p>
                  <p className="mt-1.5 w-full text-center font-mono text-[10px]">
                    {companionLinked ? (
                      <span className="text-human-deep">
                        ◐ COMPANION LINKED — AMBIENT LEDGER MERGED
                      </span>
                    ) : (
                      <span className="text-ink-faint">COMPANION NOT DETECTED — TAB-ONLY VIEW</span>
                    )}
                  </p>
                  {vouchedSeconds >= 1 && (
                    <p className="mt-1.5 w-full border-l-2 border-human bg-paper-deep px-2 py-1 text-[11px] text-human-deep">
                      {Math.round(vouchedSeconds)}s away from this tab, vouched for by the
                      companion — still observed.
                    </p>
                  )}
                  {hiddenSeconds >= 1 && (
                    <p className="mt-1.5 w-full border-l-2 border-machine bg-paper-deep px-2 py-1 text-[11px] text-machine-deep">
                      {Math.round(hiddenSeconds)}s away from this tab — unobserved time is scored
                      50/50 human/AI.
                    </p>
                  )}
                </>
              ) : (
                <p className="py-10 text-sm text-ink-faint">No applicable phases.</p>
              )}
              <button
                type="button"
                onClick={seal}
                disabled={!content.trim() || !score || sealing}
                className="mt-4 w-full bg-human py-3 font-display text-lg font-semibold text-paper transition-colors hover:bg-human-deep disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sealing ? "Sealing…" : "Seal this work"}
              </button>
              <p className="mt-2 text-center text-[11px] text-ink-faint">
                Signs the score, ledger and evidence with your key. Irreversibly honest.
              </p>
            </div>

            <div className="rise rise-4 mt-6">
              <div className="flex items-baseline justify-between">
                <p className="doc-label">Phase ledger</p>
                <p className="font-mono text-[10px] text-ink-faint">0 none → 4 autonomous</p>
              </div>
              <PhaseLedgerEditor phases={phases} onChange={setPhases} flags={flags} />
            </div>

            {parts.length > 0 && (
              <div className="mt-6 border border-line-strong bg-paper-raised p-4">
                <p className="doc-label">
                  Multi-part work · {parts.length} sealed part{parts.length > 1 ? "s" : ""}
                </p>
                <ul className="mt-2 divide-y divide-line">
                  {parts.map((p, i) => (
                    <li key={i} className="flex items-baseline justify-between py-1.5 text-xs">
                      <span className="truncate pr-2">
                        {i + 1}. {p.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-ink-soft">
                        {p.human}% · {p.grade}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={partsLink()}
                    className="border border-ink px-2.5 py-1 font-mono text-[10px] hover:bg-ink hover:text-paper"
                  >
                    Verify all together →
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(parts.map((p) => p.token).join("\n"));
                      setCopied("parts");
                      setTimeout(() => setCopied(null), 1600);
                    }}
                    className="border border-ink px-2.5 py-1 font-mono text-[10px] hover:bg-ink hover:text-paper"
                  >
                    {copied === "parts" ? "Copied ✓" : "Copy all tokens"}
                  </button>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
                  Each part has its own session, evidence and seal — the verifier rolls them up
                  weighted by size, graded by the weakest part.
                </p>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* ------------------------------------------------ sealed overlay */}
      {sealed && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 backdrop-blur-[2px]">
          <div className="mx-auto my-8 w-full max-w-3xl px-4">
            <div className="seal-stamp mb-4 flex justify-center" style={{ transform: "rotate(-8deg)" }}>
              <span className="border-2 border-human px-4 py-1 font-display text-xl font-semibold uppercase tracking-widest text-human">
                Sealed
              </span>
            </div>

            <CertificateView
              payload={sealed.payload}
              keyFingerprint={sealed.fingerprint}
              contentVerified
            />

            <div className="mt-4 border-2 border-ink bg-paper-raised p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="doc-label">Certificate token</p>
                  <p className="mt-2 max-h-28 overflow-y-auto break-all font-mono text-[10px] leading-relaxed text-ink-soft">
                    {sealed.token}
                  </p>
                </div>
                {qr && (
                  <div className="shrink-0 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={qr} alt="QR code to verify on a phone" width={96} height={96} className="border border-line-strong" />
                    <p className="doc-label mt-1 text-[8px]">Scan to verify</p>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copy("token")}
                  className="border border-ink px-3 py-1.5 font-mono text-xs hover:bg-ink hover:text-paper"
                >
                  {copied === "token" ? "Copied ✓" : "Copy token"}
                </button>
                <button
                  type="button"
                  onClick={() => copy("link")}
                  className="border border-ink px-3 py-1.5 font-mono text-xs hover:bg-ink hover:text-paper"
                >
                  {copied === "link" ? "Copied ✓" : "Copy verify link"}
                </button>
                <a
                  href={`/verify?c=${encodeURIComponent(sealed.token)}`}
                  className="border border-human bg-human px-3 py-1.5 font-mono text-xs text-paper hover:bg-human-deep"
                >
                  Open in verifier →
                </a>
                <button
                  type="button"
                  onClick={startNextPart}
                  className="border border-ink px-3 py-1.5 font-mono text-xs hover:bg-ink hover:text-paper"
                  title="Bank this seal and start a fresh part (next slide, next section) with its own tracking session"
                >
                  Seal &amp; start next part →
                </button>
                <button
                  type="button"
                  onClick={() => setSealed(null)}
                  className="ml-auto px-3 py-1.5 font-mono text-xs text-ink-soft underline underline-offset-2"
                >
                  Back to studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
