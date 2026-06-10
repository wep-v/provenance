import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Privacy — Provenance",
  description: "Provenance collects nothing. All tracking is local; you choose what to seal and share.",
};

const SECTIONS: [string, string][] = [
  [
    "No servers, no accounts, no collection",
    "Provenance has no user database and no analytics. This website verifies certificates in your browser. The Companion app and browser extension run entirely on your machine and send observations only to each other over your computer's loopback interface (127.0.0.1) — nothing is transmitted to us or anyone else.",
  ],
  [
    "What the trackers observe",
    "The Companion records which application is frontmost (categorized as AI / creation / other), copy events with their sizes, and tracking gaps. The extension records which classified sites are active and the size of copies and pastes on them. Under opt-in deep observation, your prompts to AI sites are classified locally (asking / generating / refining) and immediately discarded — only the category and character count are kept. No keystroke content, no page content, and no screenshots are ever stored.",
  ],
  [
    "You publish only what you seal",
    "Tracked data leaves your machine in exactly one case: when you choose to stamp a work, the evidence summary (counts, durations, categories — never content) is embedded in the certificate you share. You see everything a certificate contains before sending it.",
  ],
  [
    "Retention and deletion",
    "Detail that has fed a sealed work is automatically folded into anonymous totals after an adaptive horizon (twice your longest observed project span, between 14 and 180 days). Evidence for unsealed work is never auto-deleted. 'Erase all tracked data' in the Companion deletes everything immediately. Uninstalling the app or extension removes all of its data.",
  ],
  [
    "Contact",
    "Provenance is open source — the complete behavior of every component can be audited at github.com/wep-v/provenance, and the certificate format is specified at /format.",
  ],
];

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <p className="doc-label rise rise-1">Privacy policy</p>
        <h1 className="rise rise-1 font-display mt-2 text-4xl font-semibold tracking-tight">
          We can&rsquo;t leak what we never hold.
        </h1>
        <div className="mt-8 space-y-8">
          {SECTIONS.map(([title, body]) => (
            <section key={title} className="ledger-rule pt-4">
              <h2 className="font-display text-xl font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
