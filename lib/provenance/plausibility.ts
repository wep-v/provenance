import type { Manifest } from "./types";

/**
 * How much of the artifact's text was actually witnessed arriving
 * (typed or pasted under observation), as a 0–1 ratio of content length.
 * Low ratios mean most of the work materialized outside the tracker's
 * sight — a verifier should weigh the declarations accordingly.
 * Returns null when the certificate predates contentChars or has no evidence.
 */
export function observedAuthorshipRatio(manifest: Manifest): number | null {
  const chars = manifest.work.contentChars;
  const ev = manifest.evidence;
  if (!chars || chars <= 0 || !ev) return null;
  const witnessed = ev.typedChars + ev.pastedChars;
  return Math.round(Math.min(1, witnessed / chars) * 1000) / 1000;
}
