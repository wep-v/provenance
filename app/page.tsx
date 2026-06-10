import Link from "next/link";
import {
  AI_LEVEL_META,
  PHASES,
  PHASE_META,
  TIERS,
  type AiLevel,
} from "@/lib/provenance";
import { ScoreSeal } from "@/components/ScoreSeal";
import { SplitBar } from "@/components/SplitBar";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

const STEPS = [
  {
    n: "01",
    title: "Track",
    body: "Work in the Studio. It observes how the work actually happens — what you type, what you paste, how long you spend, and every time you reach for AI. Nothing leaves the page.",
  },
  {
    n: "02",
    title: "Score",
    body: "Five phases of creation — conception, research, drafting, refinement, production — each declared on a five-level scale from entirely human to fully autonomous, weighted by how much authorship each phase carries.",
  },
  {
    n: "03",
    title: "Seal",
    body: "One click signs the score, the phase ledger and the observed evidence with a key that only your browser holds. The result is a single portable token.",
  },
  {
    n: "04",
    title: "Verify",
    body: "Anyone can check the seal — offline, no account. The signature is verified and the score is recomputed from the ledger, so an inflated number fails even with a valid signature.",
  },
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main>
      {/* ------------------------------------------------------- hero */}
      <section className="border-b border-line-strong">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="doc-label rise rise-1">The authenticity ledger</p>
            <h1 className="rise rise-2 font-display mt-4 text-6xl font-semibold leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
              Proof of
              <br />
              <em className="text-human">human.</em>
            </h1>
            <p className="rise rise-3 mt-6 max-w-md text-base leading-relaxed text-ink-soft">
              Soon, everything you read could have been made by a machine. Provenance tracks how
              a work was actually made, scores the split between human and AI, and seals it into
              a certificate anyone can verify.
            </p>
            <div className="rise rise-4 mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/studio"
                className="bg-human px-7 py-3.5 font-display text-lg font-semibold text-paper transition-colors hover:bg-human-deep"
              >
                Make something →
              </Link>
              <Link
                href="/verify"
                className="border-2 border-ink px-7 py-3 font-display text-lg font-semibold transition-colors hover:bg-ink hover:text-paper"
              >
                Verify a seal
              </Link>
            </div>
          </div>
          <div className="rise rise-3 flex justify-center">
            <ScoreSeal human={82} tier="human-led" size={300} />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- spectrum */}
      <section className="border-b border-line-strong bg-paper-deep/40">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <p className="doc-label">The spectrum</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Not a verdict. A ratio.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
            The point isn&rsquo;t to shame AI use — it&rsquo;s transparency. A work is somewhere
            between 100% human and 100% machine, and the receiver deserves to know where. Send
            just the number, or the full ledger of who did what.
          </p>
          <div className="mt-8 grid gap-px border border-line-strong bg-line-strong sm:grid-cols-5">
            {TIERS.map((tier, i) => {
              const sample = [98, 85, 55, 25, 4][i];
              return (
                <div key={tier.id} className="bg-paper px-4 py-5">
                  <p className="font-mono text-[10px] text-ink-faint">
                    {tier.min}–{i === 0 ? 100 : TIERS[i - 1].min - 1}% HUMAN
                  </p>
                  <p className="font-display mt-1 text-xl font-semibold">{tier.label}</p>
                  <div className="mt-3">
                    <SplitBar human={sample} height={6} showLegend={false} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- how it works */}
      <section className="border-b border-line-strong">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <p className="doc-label">The method</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Track. Score. Seal. Verify.
          </h2>
          <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {STEPS.map((step) => (
              <div key={step.n} className="ledger-rule pt-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm text-human">{step.n}</span>
                  <h3 className="font-display text-2xl font-semibold">{step.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- the ledger model */}
      <section className="border-b border-line-strong bg-paper-deep/40">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-2">
          <div>
            <p className="doc-label">Five phases</p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
              Authorship has anatomy.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              An email where AI suggested the idea is a different thing from one it wrote
              outright. Each phase carries the weight of its share of authorship.
            </p>
            <div className="mt-6 divide-y divide-line border-y border-line-strong">
              {PHASES.map((id) => (
                <div key={id} className="flex items-baseline justify-between py-3">
                  <div>
                    <span className="font-display text-lg font-semibold">
                      {PHASE_META[id].label}
                    </span>
                    <span className="ml-3 text-xs text-ink-soft">{PHASE_META[id].description}</span>
                  </div>
                  <span className="font-mono text-sm text-ink-soft">{PHASE_META[id].weight}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="doc-label">Five levels</p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
              From none to autonomous.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Within each phase, AI involvement is declared on a five-point scale — and the
              declaration travels with the evidence that keeps it honest.
            </p>
            <div className="mt-6 divide-y divide-line border-y border-line-strong">
              {([0, 1, 2, 3, 4] as AiLevel[]).map((level) => (
                <div key={level} className="flex items-baseline gap-4 py-3">
                  <span
                    className={`font-mono text-sm ${level === 0 ? "text-human" : level >= 3 ? "text-machine-deep" : "text-ink-soft"}`}
                  >
                    L{level}
                  </span>
                  <div>
                    <span className="font-display text-lg font-semibold">
                      {AI_LEVEL_META[level].label}
                    </span>
                    <span className="ml-3 text-xs text-ink-soft">
                      {AI_LEVEL_META[level].description}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- defense stack */}
      <section className="border-b border-line-strong">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <p className="doc-label">The defense stack</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Hiding costs more than honesty.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
            No system can prove the absence of AI. What this one does instead: every known
            way of cheating leaves a visible mark on the certificate.
          </p>
          <div className="mt-8 grid gap-px border border-line-strong bg-line-strong sm:grid-cols-2 lg:grid-cols-3">
            {[
              [
                "Close the tracker",
                "Gaps are recorded; unobserved time is scored 50/50 and the grade drops. Quit-and-relaunch comes back as blind time on the ledger.",
              ],
              [
                "Retype AI output by hand",
                "Keystroke rhythm is analyzed: steady, pause-free, correction-free typing is flagged as transcription-like — on the certificate, where the receiver sees it.",
              ],
              [
                "Use AI on another surface",
                "The desktop companion and browser extension merge their view into the seal: ambient AI time and AI-site copies travel with the certificate.",
              ],
              [
                "Stamp someone else's work",
                "The artifact's size is sealed. If witnessed text accounts for a fraction of it, the certificate says so.",
              ],
              [
                "Hide AI inside a blend",
                "Multi-part works carry one seal per part; the roll-up is weighted by size and graded by the weakest part.",
              ],
              [
                "Inflate the number",
                "Verifiers recompute the score, the coverage ratio and the grade from the sealed record. Any mismatch breaks the seal.",
              ],
            ].map(([attack, counter]) => (
              <div key={attack} className="bg-paper px-5 py-5">
                <p className="font-display text-lg font-semibold text-machine-deep line-through decoration-human decoration-2">
                  {attack}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{counter}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- honesty */}
      <section className="border-b border-line-strong">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <p className="doc-label">Read the fine print</p>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            What a seal proves — and what it doesn&rsquo;t.
          </h2>
          <div className="mt-8 grid gap-px border border-line-strong bg-line-strong md:grid-cols-2">
            <div className="bg-paper p-6">
              <p className="font-mono text-xs text-human-deep">✓ A VALID SEAL PROVES</p>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                <li>— The record is exactly what the keyholder sealed; any alteration breaks it.</li>
                <li>— The score is honestly computed from the declared ledger; it cannot be inflated.</li>
                <li>— The content (if you check it) is byte-for-byte what was sealed.</li>
                <li>— The observed evidence — typing, pasting, assists — is the original record.</li>
                <li>
                  — How much was witnessed: unobserved time is scored 50/50 human/AI, and the
                  attestation grade (A continuously observed · B partial · C declaration-only)
                  is sealed in. Hiding from the tracker costs trust instead of forging it.
                </li>
              </ul>
            </div>
            <div className="bg-paper p-6">
              <p className="font-mono text-xs text-machine-deep">✗ IT DOES NOT PROVE</p>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
                <li>
                  — Who holds the key. Binding keys to people needs an identity layer — the slot
                  a zero-knowledge registry fills.
                </li>
                <li>
                  — That declarations are true. That&rsquo;s why evidence ships alongside them,
                  so you can judge the claim against the record.
                </li>
                <li>— Anything about work done outside the Studio&rsquo;s sight.</li>
              </ul>
              <p className="mt-4 text-xs italic text-ink-faint">
                Honest tools say what they can&rsquo;t do. The PRV1 format is the contract those
                future layers plug into.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- closing */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Your work has a story.
            <br />
            <em className="text-human">Sign it.</em>
          </h2>
          <Link
            href="/studio"
            className="mt-8 inline-block bg-ink px-8 py-4 font-display text-lg font-semibold text-paper transition-colors hover:bg-human"
          >
            Open the Studio →
          </Link>
        </div>
      </section>
      </main>
      <SiteFooter />
    </div>
  );
}
