import {
  AI_LEVEL_META,
  GRADE_META,
  PHASES,
  PHASE_META,
  TYPING_VERDICT_META,
  computeScore,
  observedAuthorshipRatio,
  type CertificatePayload,
} from "@/lib/provenance";
import { ScoreSeal } from "./ScoreSeal";
import { SplitBar } from "./SplitBar";

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  return m < 60 ? `${m}m ${seconds % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** The certificate rendered as a document — the receipt of how a work was made. */
export function CertificateView({
  payload,
  keyFingerprint,
  contentVerified,
}: {
  payload: CertificatePayload;
  keyFingerprint: string;
  /** undefined = content not checked; true/false = checked result. */
  contentVerified?: boolean;
}) {
  const { manifest, score, issued } = payload;
  const breakdown = computeScore(manifest.phases).phaseBreakdown;
  const ev = manifest.evidence;
  const issuedDate = new Date(issued.at);
  const authorship = observedAuthorshipRatio(manifest);

  return (
    <article className="relative border-2 border-ink bg-paper-raised shadow-[6px_6px_0_var(--paper-deep)]">
      {/* Engraved double border */}
      <div className="pointer-events-none absolute inset-1.5 border border-line-strong" />
      <div className="relative px-6 py-8 sm:px-10 sm:py-10">
        {/* Heading block */}
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="doc-label">Certificate of provenance</p>
            <h2 className="font-display mt-2 text-3xl font-semibold leading-tight sm:text-4xl">
              {manifest.work.title || "Untitled work"}
            </h2>
            <p className="mt-2 font-mono text-xs text-ink-soft">
              {manifest.work.kind.toUpperCase()} · SEALED{" "}
              {issuedDate.toISOString().slice(0, 10)}{" "}
              {issuedDate.toISOString().slice(11, 16)} UTC
            </p>
            <p
              className={`mt-3 inline-block border-2 px-2.5 py-1 font-mono text-xs font-semibold ${
                score.grade === "A"
                  ? "border-human-deep text-human-deep"
                  : score.grade === "B"
                    ? "border-seal-gold text-seal-gold"
                    : "border-machine-deep text-machine-deep"
              }`}
            >
              {GRADE_META[score.grade].label.toUpperCase()} · {GRADE_META[score.grade].description}
            </p>
          </div>
          <div className="shrink-0 self-center sm:self-start">
            <ScoreSeal human={score.human} tier={score.tier} size={190} />
          </div>
        </div>

        <div className="ledger-rule mt-6 pt-6">
          <SplitBar human={score.human} />
          <p className="mt-3 font-mono text-[11px] text-ink-soft">
            DECLARED {score.declaredHuman}% HUMAN · {Math.round(score.coverageRatio * 100)}% OF
            SESSION OBSERVED · UNOBSERVED TIME SCORED 50/50 → SEALED {score.human}%
          </p>
        </div>

        {/* Phase ledger */}
        <div className="mt-8">
          <p className="doc-label mb-3">Phase ledger</p>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink/70 text-left">
                <th className="doc-label py-2 pr-2 font-semibold">Phase</th>
                <th className="doc-label py-2 pr-2 font-semibold">AI involvement</th>
                <th className="doc-label hidden py-2 pr-2 text-right font-semibold sm:table-cell">
                  Weight
                </th>
                <th className="doc-label py-2 text-right font-semibold">AI points</th>
              </tr>
            </thead>
            <tbody>
              {PHASES.map((id) => {
                const decl = manifest.phases[id];
                const row = breakdown[id];
                return (
                  <tr key={id} className="border-b border-line">
                    <td className="py-2.5 pr-2 align-top">
                      <span className={decl.applicable ? "" : "text-ink-faint line-through"}>
                        {PHASE_META[id].label}
                      </span>
                      {decl.notes && (
                        <p className="mt-0.5 text-xs italic text-ink-soft">“{decl.notes}”</p>
                      )}
                      {decl.tools && decl.tools.length > 0 && (
                        <p className="mt-0.5 font-mono text-[11px] text-ink-faint">
                          {decl.tools.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 align-top">
                      {decl.applicable ? (
                        <>
                          <span
                            className={
                              decl.level === 0 ? "text-human-deep" : decl.level >= 3 ? "text-machine-deep" : ""
                            }
                          >
                            {AI_LEVEL_META[decl.level].label}
                          </span>
                          <span className="ml-2 font-mono text-[11px] text-ink-faint">
                            L{decl.level}
                          </span>
                        </>
                      ) : (
                        <span className="text-ink-faint">Not applicable</span>
                      )}
                    </td>
                    <td className="hidden py-2.5 pr-2 text-right align-top font-mono text-xs text-ink-soft sm:table-cell">
                      {row.weight}
                    </td>
                    <td className="py-2.5 text-right align-top font-mono text-xs">
                      {row.aiPoints > 0 ? (
                        <span className="text-machine-deep">−{row.aiPoints}</span>
                      ) : (
                        <span className="text-ink-faint">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Evidence */}
        {ev && (
          <div className="mt-8">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <p className="doc-label">Observed evidence</p>
              {ev.sensors && ev.sensors.length > 0 && (
                <p className="font-mono text-[10px] text-ink-soft">
                  OBSERVED BY:{" "}
                  {ev.sensors
                    .map(
                      (s) =>
                        ((
                          {
                            studio: "STUDIO",
                            companion: "COMPANION",
                            extension: "EXTENSION",
                            "extension.deep": "EXTENSION (DEEP)",
                          }
                        )[s] ?? s.toUpperCase()),
                    )
                    .join(" · ")}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
              {[
                ["Typed", ev.typedChars.toLocaleString() + " ch"],
                ["Pasted", ev.pastedChars.toLocaleString() + " ch"],
                ["Paste events", String(ev.pasteEvents)],
                ["Active time", formatDuration(ev.activeSeconds)],
                ["AI assists", String(ev.aiAssists.length)],
                ...(ev.coverage
                  ? ([
                      ["Observed", formatDuration(Math.round(ev.coverage.observedSeconds))],
                      ["Unobserved", formatDuration(Math.round(ev.coverage.unobservedSeconds))],
                    ] as [string, string][])
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="border-l border-line-strong pl-3">
                  <dt className="doc-label text-[10px]">{k}</dt>
                  <dd className="mt-0.5 font-mono text-sm">{v}</dd>
                </div>
              ))}
            </dl>
            {authorship !== null && (
              <p
                className={`mt-4 border-l-2 px-3 py-2 text-xs leading-relaxed ${
                  authorship < 0.5
                    ? "border-machine bg-paper-deep text-machine-deep"
                    : "border-line-strong text-ink-soft"
                }`}
              >
                <span className="doc-label text-[10px]">Plausibility · </span>
                Witnessed text events account for {Math.round(authorship * 100)}% of the
                artifact&rsquo;s {manifest.work.contentChars!.toLocaleString()} characters.
                {authorship < 0.5 && (
                  <span className="mt-1 block font-semibold">
                    ⚠ Most of this artifact materialized outside the tracker&rsquo;s sight.
                  </span>
                )}
              </p>
            )}
            {ev.aiInteraction && (
              <p className="mt-4 border-l-2 border-line-strong px-3 py-2 text-xs leading-relaxed text-ink-soft">
                <span className="doc-label text-[10px]">AI interaction (deep observation) · </span>
                {ev.aiInteraction.askPrompts + ev.aiInteraction.generatePrompts + ev.aiInteraction.refinePrompts}{" "}
                prompts — {ev.aiInteraction.askPrompts} asking, {ev.aiInteraction.generatePrompts}{" "}
                generating, {ev.aiInteraction.refinePrompts} refining ·{" "}
                {ev.aiInteraction.pastedIntoAiChars.toLocaleString()} ch of the creator&rsquo;s
                text into AI · {ev.aiInteraction.aiTextIntoWork} AI copy
                {ev.aiInteraction.aiTextIntoWork === 1 ? "" : "ies"} matched into the work.
                {ev.aiInteraction.aiTextIntoWork > 0 &&
                  manifest.phases.drafting.applicable &&
                  manifest.phases.drafting.level < 2 && (
                    <span className="mt-1 block font-semibold text-machine-deep">
                      ⚠ AI text was confirmed entering the work, but Drafting is declared{" "}
                      {manifest.phases.drafting.level === 0 ? "fully human" : "consulted only"}.
                    </span>
                  )}
                {ev.aiInteraction.askPrompts > 0 &&
                  ev.aiInteraction.generatePrompts === 0 &&
                  ev.aiInteraction.aiTextIntoWork === 0 && (
                    <span className="mt-1 block text-human-deep">
                      Interaction shape is consistent with research use — asking, not generating.
                    </span>
                  )}
              </p>
            )}
            {ev.ambient && (
              <p className="mt-4 border-l-2 border-line-strong px-3 py-2 text-xs leading-relaxed text-ink-soft">
                <span className="doc-label text-[10px]">Ambient (companion) · </span>
                During this session the desktop tracker saw{" "}
                {Math.round(ev.ambient.aiSeconds / 60)}m in AI tools,{" "}
                {Math.round(ev.ambient.creationSeconds / 60)}m in creation tools, and{" "}
                {ev.ambient.aiCopiedChars.toLocaleString()} characters copied from AI sources
                elsewhere on the machine.
                {ev.ambient.aiSeconds > 60 &&
                  manifest.phases.drafting.level === 0 &&
                  manifest.phases.research.level === 0 && (
                    <span className="mt-1 block font-semibold text-machine-deep">
                      ⚠ Substantial ambient AI activity with no AI declared in any phase.
                    </span>
                  )}
              </p>
            )}
            {ev.typing && ev.typing.verdict !== "insufficient" && (
              <p
                className={`mt-4 border-l-2 px-3 py-2 text-xs leading-relaxed ${
                  ev.typing.verdict === "transcription"
                    ? "border-machine bg-paper-deep text-machine-deep"
                    : "border-line-strong text-ink-soft"
                }`}
              >
                <span className="doc-label text-[10px]">Typing rhythm · </span>
                {TYPING_VERDICT_META[ev.typing.verdict]}
                <span className="ml-1 font-mono text-[10px] text-ink-faint">
                  ({ev.typing.samples} keys · {ev.typing.longPausesPer100}/100 pauses ·{" "}
                  {Math.round(ev.typing.backspaceRatio * 100)}% corrections)
                </span>
                {(() => {
                  // Rhythm alone never accuses — fast fluent typists exist.
                  // The warning requires an independent corroborating signal.
                  const corroborated =
                    (ev.ambient && ev.ambient.aiSeconds > 60) ||
                    (ev.aiInteraction &&
                      (ev.aiInteraction.generatePrompts > 0 || ev.aiInteraction.aiTextIntoWork > 0)) ||
                    (authorship !== null && authorship < 0.5);
                  return ev.typing!.verdict === "transcription" &&
                    manifest.phases.drafting.applicable &&
                    manifest.phases.drafting.level === 0 ? (
                    corroborated ? (
                      <span className="mt-1 block font-semibold">
                        ⚠ Steady rhythm plus corroborating AI signals in this session — the
                        fully-human Drafting claim deserves scrutiny.
                      </span>
                    ) : (
                      <span className="mt-1 block text-ink-faint">
                        Rhythm alone is not evidence of copying — fluent writers type steadily.
                        No corroborating AI signal was observed this session.
                      </span>
                    )
                  ) : null;
                })()}
              </p>
            )}
          </div>
        )}

        {/* Attestation footer */}
        <div className="ledger-rule mt-8 flex flex-col gap-3 pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="doc-label text-[10px]">Sealed by key</p>
            <p className="mt-1 font-mono text-sm tracking-wider">{keyFingerprint}</p>
            <p className="mt-0.5 font-mono text-[10px] text-ink-faint">
              {issued.alg} · content sha-256 {manifest.work.contentHash.slice(0, 12)}…
            </p>
          </div>
          <div className="text-left sm:text-right">
            {contentVerified === true && (
              <p className="font-mono text-xs text-human-deep">✓ CONTENT MATCHES SEAL</p>
            )}
            {contentVerified === undefined && (
              <p className="font-mono text-xs text-ink-faint">CONTENT NOT CHECKED</p>
            )}
            <p className="mt-1 font-mono text-xs text-ink-soft">✓ SIGNATURE VALID · SCORE RECOMPUTED</p>
          </div>
        </div>
      </div>
    </article>
  );
}
