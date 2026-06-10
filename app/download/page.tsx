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
            <div className="mt-3 text-[11px] leading-relaxed text-ink-faint">
              <p>
                Unzip and drag to Applications. macOS will say the app is{" "}
                <strong>&ldquo;damaged&rdquo;</strong> — it isn&rsquo;t; that&rsquo;s
                Gatekeeper&rsquo;s message for unsigned beta downloads. Clear it once in
                Terminal, then open normally:
              </p>
              <pre className="mt-1.5 overflow-x-auto border border-line-strong bg-paper p-2 font-mono text-[10px]">
                xattr -dr com.apple.quarantine &quot;/Applications/Provenance Companion.app&quot;
              </pre>
              <p className="mt-1">Look for ◐ in your menu bar.</p>
            </div>
          </div>

          {/* Extension */}
          <div className="rise rise-4 border-2 border-ink bg-paper-raised p-6 shadow-[5px_5px_0_var(--paper-deep)]">
            <p className="doc-label">Browser extension · pick yours</p>
            <h2 className="font-display mt-1 text-2xl font-semibold">Eyes inside the browser</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              AI sites vs. writing sites, and (opt-in) how you use AI — asking, generating, or
              refining, classified on-device. Paired with the Companion it unlocks Grade A;
              alone it cannot, since another browser or window could sit outside its sight.
            </p>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-ink-soft">
              <div>
                <p className="font-semibold text-ink">Chrome · Brave · Edge · Arc</p>
                <p>
                  <a className="underline decoration-line-strong underline-offset-2 hover:text-human" href="/downloads/provenance-extension-chromium.zip">
                    Download zip
                  </a>{" "}
                  → unzip → <span className="font-mono text-[11px]">chrome://extensions</span> (or{" "}
                  <span className="font-mono text-[11px]">brave://extensions</span>) → Developer
                  mode → Load unpacked → select the folder.
                </p>
              </div>
              <div>
                <p className="font-semibold text-ink">Firefox</p>
                <p>
                  <a className="underline decoration-line-strong underline-offset-2 hover:text-human" href="/downloads/provenance-extension-firefox.zip">
                    Download zip
                  </a>{" "}
                  → <span className="font-mono text-[11px]">about:debugging#/runtime/this-firefox</span>{" "}
                  → Load Temporary Add-on → pick the zip.
                </p>
              </div>
              <div>
                <p className="font-semibold text-ink">Safari</p>
                <p>
                  <a className="underline decoration-line-strong underline-offset-2 hover:text-human" href="/downloads/provenance-extension-safari.zip">
                    Download app
                  </a>{" "}
                  → open it once → Safari → Settings → Extensions → enable. (Safari requires
                  &ldquo;Allow unsigned extensions&rdquo; in the Develop menu while in beta.)
                </p>
              </div>
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-ink-faint">
              Official store listings (Chrome Web Store, Firefox Add-ons, App Store) are
              prepared and pending developer-account registration — these direct downloads are
              identical builds.
            </p>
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
