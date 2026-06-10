import Link from "next/link";

export function SiteHeader({ active }: { active?: "studio" | "verify" }) {
  return (
    <header className="border-b border-line-strong">
      <div className="mx-auto flex max-w-6xl items-baseline justify-between px-6 py-4">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-display text-xl font-semibold tracking-tight">
            Provenance
          </span>
          <span className="doc-label hidden sm:inline">Proof of human</span>
        </Link>
        <nav className="flex items-baseline gap-6">
          <Link
            href="/studio"
            className={`doc-label transition-colors hover:text-human ${
              active === "studio" ? "text-human" : ""
            }`}
          >
            Studio
          </Link>
          <Link href="/download" className="doc-label transition-colors hover:text-human">
            Download
          </Link>
          <Link
            href="/verify"
            className={`doc-label transition-colors hover:text-human ${
              active === "verify" ? "text-human" : ""
            }`}
          >
            Verify
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line-strong">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 sm:flex-row sm:items-baseline sm:justify-between">
        <p className="doc-label">
          Provenance ·{" "}
          <Link href="/format" className="underline decoration-line-strong underline-offset-2 hover:text-human">
            Format PRV1
          </Link>
        </p>
        <p className="font-mono text-[11px] text-ink-faint">
          Certificates are self-contained and verify offline. No accounts. No database.
        </p>
      </div>
    </footer>
  );
}
