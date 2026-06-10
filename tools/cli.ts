/**
 * provenance — standalone PRV1 verifier (reference implementation).
 *
 *   node bin/provenance.cjs verify <token | tokenfile> [--content <file>]
 *
 * Verifies entirely locally: signature, score recomputation, optional
 * content binding. Exit 0 = valid, 1 = invalid/error. Exists so nobody
 * has to trust the website — see /format for the spec.
 */
import { readFileSync, existsSync } from "node:fs";
import {
  GRADE_META,
  PHASES,
  PHASE_META,
  AI_LEVEL_META,
  TYPING_VERDICT_META,
  observedAuthorshipRatio,
  verifyCertificate,
} from "../lib/provenance";

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

async function main() {
  const [cmd, target, ...rest] = process.argv.slice(2);
  if (cmd !== "verify" || !target) {
    console.log("usage: provenance verify <token | tokenfile> [--content <file>]");
    process.exit(1);
  }
  const token = existsSync(target) ? readFileSync(target, "utf8").trim() : target.trim();
  const contentIdx = rest.indexOf("--content");
  const content =
    contentIdx >= 0 && rest[contentIdx + 1]
      ? readFileSync(rest[contentIdx + 1], "utf8")
      : undefined;

  const result = await verifyCertificate(token, content);
  if (!result.ok) fail(`${result.reason.toUpperCase()} — ${result.detail}`);

  const { manifest, score, issued } = result.payload;
  const line = (l: string, v: string) => console.log(`  ${l.padEnd(14)} ${v}`);

  console.log(`✓ VALID SEAL — ${manifest.work.title} (${manifest.work.kind})`);
  line("Human share", `${score.human}%  (${score.tier})`);
  line("Grade", `${score.grade} — ${GRADE_META[score.grade].description}`);
  line("Declared", `${score.declaredHuman}% human, ${Math.round(score.coverageRatio * 100)}% of session observed`);
  line("Sealed", `${issued.at} by ${result.keyFingerprint} (${issued.alg})`);
  if (content !== undefined) line("Content", "matches the sealed hash");

  console.log("  Phases:");
  for (const id of PHASES) {
    const d = manifest.phases[id];
    console.log(
      `    ${PHASE_META[id].label.padEnd(11)} ${d.applicable ? `L${d.level} ${AI_LEVEL_META[d.level].label}` : "n/a"}`,
    );
  }

  const ev = manifest.evidence;
  if (ev) {
    line(
      "Evidence",
      `${ev.typedChars} typed, ${ev.pastedChars} pasted (${ev.pasteEvents}×), ${ev.activeSeconds}s active, ${ev.aiAssists.length} AI assists`,
    );
    const ratio = observedAuthorshipRatio(manifest);
    if (ratio !== null) {
      line("Plausibility", `witnessed text covers ${Math.round(ratio * 100)}% of the artifact${ratio < 0.5 ? "  ⚠" : ""}`);
    }
    if (ev.typing && ev.typing.verdict !== "insufficient") {
      line("Typing", `${ev.typing.verdict} — ${TYPING_VERDICT_META[ev.typing.verdict]}`);
    }
    if (ev.ambient) {
      line("Ambient", `${Math.round(ev.ambient.aiSeconds / 60)}m AI tools, ${ev.ambient.aiCopiedChars} AI-copied chars elsewhere on the machine`);
    }
  } else {
    line("Evidence", "none (declaration only)");
  }
}

main().catch((e) => fail(String(e)));
