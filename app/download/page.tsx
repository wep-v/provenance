import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "Download — Provenance",
  description:
    "The Provenance Companion for macOS and the browser extension: ambient tracking, the stamp moment, and seals from inside any app.",
};

const DOWNLOAD_URL =
  "https://github.com/wep-v/provenance/releases/download/v0.2.0/ProvenanceCompanion-mac-arm64.zip";

export default function DownloadPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
        <p className="doc-label rise rise-1">Install the trackers</p>
        <h1 className="rise rise-1 font-display mt-2 text-4xl font-semibold tracking-tight">
          Seal anything you make. From anywhere.
        </h1>
        <p className="rise rise-2 mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
          The Studio on this site proves work made here. The Companion proves work made
          anywhere on your Mac — Google Docs, Word, PowerPoint, Mail, Telegram — with one
          keystroke at the moment you send.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Companion */}
          <div className="rise rise-3 border-2 border-ink bg-paper-raised p-6 shadow-[5px_5px_0_var(--paper-deep)]">
            <p className="doc-label">macOS · Apple Silicon · free</p>
            <h2 className="font-display mt-1 text-2xl font-semibold">Provenance Companion</h2>
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              <li>— Lives in your menu bar, showing your live human score</li>
              <li>— Tracks app time and clipboard provenance; no keystrokes, no uploads</li>
              <li>— <span className="font-mono text-xs">⌘⇧S</span> seals whatever you just copied — works inside any app</li>
              <li>— Activity view: tracking periods, blackout periods, your seal history</li>
              <li>— Adaptive privacy retention + one-click erase of all tracked data</li>
            </ul>
            <a
              href={DOWNLOAD_URL}
              className="mt-5 inline-block bg-human px-6 py-3 font-display text-lg font-semibold text-paper transition-colors hover:bg-human-deep"
            >
              Download for Mac ↓
            </a>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
              Unzip, drag to Applications, then <strong>right-click → Open</strong> the first
              time (the build is unsigned while in beta). Look for ◐ in your menu bar.
            </p>
          </div>

          {/* Extension */}
          <div className="rise rise-4 border-2 border-ink bg-paper-raised p-6 shadow-[5px_5px_0_var(--paper-deep)]">
            <p className="doc-label">Chrome · Brave · Arc · Edge (Safari via Xcode)</p>
            <h2 className="font-display mt-1 text-2xl font-semibold">Browser extension</h2>
            <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-soft">
              <li>— Gives the Companion eyes inside the browser: AI sites vs. writing sites</li>
              <li>— Deep observation (opt-in): how you use AI — asking vs. generating vs. refining, classified on-device</li>
              <li>— Required for Grade A certificates: full transparency earns full trust</li>
            </ul>
            <ol className="mt-4 list-decimal space-y-1 pl-5 font-mono text-xs text-ink-soft">
              <li>
                <a className="underline decoration-line-strong underline-offset-2 hover:text-human" href="https://github.com/wep-v/provenance/tree/main/extension">
                  Get the extension folder from GitHub
                </a>
              </li>
              <li>chrome://extensions → Developer mode → Load unpacked</li>
              <li>Click the extension icon → enable Deep observation</li>
            </ol>
          </div>
        </div>

        <div className="rise rise-5 mt-8 border border-line-strong bg-paper-deep/40 p-5 text-sm leading-relaxed text-ink-soft">
          <p className="doc-label mb-2">The seamless flow, anywhere</p>
          <p>
            Finish your work in Google Docs, Word, PowerPoint, Mail, Telegram — anything.
            Select it, copy it, press <span className="font-mono text-xs">⌘⇧S</span>. The
            Companion seals those exact bytes and puts the stamp on your clipboard:
            paste it under your text and send. Recipients click the link and verify on
            this site — or anywhere, since the{" "}
            <a href="/format" className="underline decoration-line-strong underline-offset-2 hover:text-human">
              format is public
            </a>
            . For finer control (adjusting phase declarations, multi-part works), click
            the ◐ menu-bar icon instead.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
