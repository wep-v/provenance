import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { VerifyClient } from "./VerifyClient";

export const metadata: Metadata = {
  title: "Verify a certificate — Provenance",
  description:
    "Check a Provenance certificate: signature, score integrity, and optionally the content itself.",
};

export default function VerifyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader active="verify" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <p className="doc-label rise rise-1">Verification desk</p>
        <h1 className="rise rise-1 font-display mt-2 text-4xl font-semibold tracking-tight">
          Check the seal.
        </h1>
        <p className="rise rise-2 mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
          Verification happens entirely in your browser: the signature is checked against the
          key embedded in the certificate, and the score is recomputed from the sealed phase
          ledger — an inflated score fails even with a valid signature.
        </p>
        <div className="mt-8">
          <Suspense>
            <VerifyClient />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
