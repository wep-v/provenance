# Bulletproofing roadmap — 12-hour autonomous session

**Started:** 2026-06-09 ~21:30 local. **Mandate:** make tracking/provenance as
thorough and bulletproof as possible across extension / desktop / web, including
orchestration between them. **Ends:** ~09:30 2026-06-10 with a full summary.

## Threat model (what "bulletproof" means here)

Self-attestation can never *prove* absence of AI (second-device / analog hole).
The achievable goal: every known evasion either (a) leaves a visible mark in the
certificate, or (b) costs more effort than honesty. Current state: tracker-off
time → 50/50 + grade penalty (done). Remaining attacks, prioritized:

| # | Attack | Countermeasure | Status |
|---|--------|----------------|--------|
| 1 | Retype AI output by hand (Studio shows it as typed) | Keystroke cadence analysis: composition vs transcription rhythm, sealed in evidence | **in progress** |
| 2 | Work split across surfaces; Studio blind to ambient context | Orchestration: Studio pulls the companion's ambient ledger + coverage into its certificates (one merged record) | queued |
| 3 | Artifact larger than evidence supports (paste into Word, stamp clipboard) | Verifier plausibility check: artifact size vs observed authorship chars, shown as a ratio | queued |
| 4 | Backfill/edit a ledger before sealing | Hash-chained heartbeat log; chain head sealed in certificate | queued |
| 5 | Stamp someone else's old work | Sealed work-span (createdAt from session start, not seal time) + coverage already binds the session window | partial |
| 6 | Per-slide / multi-part works hide AI parts inside a blended score | Multi-part certificates (one seal per part + roll-up) | queued |
| 7 | Verifier trust bootstrapping (who checks the checker) | Verifier page works fully offline/client-side (done); publish format spec page | queued |

## Order of work

1. Cadence analysis (lib + Studio + verifier display + honesty flag + tests)
2. Companion↔Studio orchestration (GET /state on the loopback ingest server;
   Studio merges ambient ledger; cross-surface coverage)
3. Verifier plausibility panel (evidence-accounts-for-content ratio)
4. Hash-chained session log → chain head in certificate
5. Multi-part (per-slide) certificates if time allows
6. Format spec page (/format) documenting PRV1 for third-party verifiers

## Worklog

- 21:3x — roadmap written; starting cadence analysis.
- 21:5x — #1 DONE: cadence analysis (lib/provenance/cadence.ts). Composition vs
  transcription verdict sealed in evidence (summary only, raw timings never leave
  the page). Studio flags live; certificate warns verifiers when rhythm says
  transcription but drafting is declared human. E2E: 460-char steady retype at
  55ms/key → flagged in studio AND on the sealed certificate. 51 tests green.
- 22:1x — #2 DONE: orchestration. Companion serves GET /state on the loopback
  ingest port; Studio polls it, baselines at session start, merges the ambient
  delta into sealed evidence (Evidence.ambient). Tab-hidden time becomes
  companion-vouched (observed, not 50/50) when linked; ambient AI activity the
  Studio can't see becomes a live flag + sealed record. E2E: hidden tab stayed
  Grade A/100% observed via vouching while a 1,200-char chatgpt.com copy was
  flagged and sealed into the cert.
- 22:3x — #3 DONE: plausibility. work.contentChars sealed into manifests;
  observedAuthorshipRatio() shows what share of the artifact was witnessed
  arriving; verifier warns below 50% ("stamp someone else's work" attack now
  visibly self-discrediting).
- 22:4x — #4 DONE: multi-part verification. /verify accepts several tokens
  (one per slide/part); roll-up weighted by part size, grade set by the weakest
  part, invalid parts force Grade C. E2E: human slide + AI slide → 73% human,
  Grade A, 2/2 valid, plausibility warning on the unwitnessed part.
- 22:5x — #5 (spec) DONE: /format page publishes the complete PRV1 spec
  (token structure, payload schema, mandatory score recomputation, verification
  procedure, trust model) so third parties can verify independently. Footer links it.
- DECISION — hash-chained heartbeat log REJECTED: the chain has no secret, so the
  keyholder (the only realistic attacker for their own session file) can recompute
  it trivially. It would only defend against third-party file edits, which the
  signature already covers at seal time. Honest no.
- README gains "The defense stack" table mapping each evasion to its counter,
  plus the stated limit (second-device paraphrasing is undetectable by design).
- 23:0x — iteration 2: Studio multi-part authoring (Seal & start next part:
  banks the seal, resets tracker/coverage/phases for the next part; parts panel
  with combined verify link + copy-all). QR code on every seal for phone
  verification (the mobile surface: scan -> verify on the phone's browser).
  Landing page gains the defense-stack section (six crossed-out attacks).
  Regression: companion stamp + web cross-verify still green (100% / Grade A);
  55 unit tests; all E2Es passing.
- 23:2x — iteration 2b: send-moment nudge (companion notifies once per 2min
  when >=200 chars are copied from a creation app: "About to send this? Click
  to attach your humanness stamp" — the original 'only appears when finishing'
  UX). Legacy pre-coverage tokens now report unsupported-version instead of
  the misleading "Score forged". Visual QA sweep: landing w/ defense stack,
  /format, and phone-size verify (QR-scan landing path) all clean. 56 tests.
- 23:4x — iteration 3: fuzz suite (500+ adversarial mutations — substitutions,
  truncations, extensions, garbage, signature swaps between valid tokens —
  zero false verifications) and a standalone CLI reference verifier
  (npm run build:cli -> node bin/provenance.cjs verify <token>) so PRV1 can be
  checked without trusting the website. npm audit: 2 moderate findings are
  Next.js-pinned postcss (build-time stringifier, not in our threat path) —
  documented, fix ships upstream.
- 00:0x — iteration 4: extension live-load E2E (real Chromium + unpacked
  extension): service worker registers, real copy on medium.com relays through
  background -> loopback ingest -> companion ledger (258ch, creation). Honest
  gate confirmed: with no browser frontmost on the Mac, heartbeat time is NOT
  booked. CAPSTONE tri-surface E2E: extension on real claude.ai + companion +
  Studio simultaneously — mid-session AI-site copy (257ch) flagged live in the
  Studio and sealed into the certificate's ambient record. Session-scoping
  honesty confirmed: pre-session AI copies are correctly excluded from the
  work's delta. Companion README added.
- 00:2x — iteration 5: accessibility audit (axe) across all four pages. Fixed:
  unnamed kind <select> (critical), --ink-faint contrast raised to >=4.5:1
  (web + companion panel), <main> landmark + sr-only h1 where missing.
  Re-audit: 0 violations on /, /studio, /verify, /format. 60 tests green.
- 00:4x — iteration 7: codified the ad-hoc E2E scenarios into repeatable
  gauntlets — npm run e2e:web (6 checks: round-trip, tamper, coverage
  degradation, cadence flag, multi-part roll-up) and npm run e2e:companion
  (4 checks: extension ingest, web cross-verify, quit-relaunch gap, grade
  degradation). Both pass: 10/10.
- 09:1x (post-loop, user-directed) — DEEP OBSERVATION + TIERED TRUST + RETENTION:
  (1) Extension deep mode (opt-in toggle): prompt intent classified locally
  (ask/generate/refine — text never leaves the page), paste-ins to AI,
  copy->paste correlation confirming AI text entering the work. (2) Inference
  v2: AI time alone never moves Drafting (fixes research-use mislabeling);
  generation prompts and confirmed text-flow do. (3) Cadence demoted: rhythm
  alone describes, warning requires corroboration. (4) Transparency-capped
  grades: Grade A requires deep observation; standard sensors cap at B; sealed
  sensors list shown on certificates. (5) Privacy retention engine: adaptive
  horizon (2x longest project span, 14-180d), folds sealed-and-aged detail
  into anonymous totals, never deletes unsealed work's evidence, plus an
  instant full purge. E2E on real claude.ai + medium.com: 62% human at Grade A
  with confirmed AI-text-into-work. 81 unit tests; both gauntlets 10/10.
