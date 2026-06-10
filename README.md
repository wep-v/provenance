# Provenance — Proof of human

As AI-made work becomes indistinguishable from human work, the people receiving it
deserve to know the split. Provenance tracks **how a work was actually made**, scores
the human/AI ratio, and seals it into a certificate anyone can verify — offline, with
no account and no database.

## How it works

1. **Track** — Work in the [Studio](/studio). It observes what you type, what you
   paste, how long you spend, and every AI assist you invoke. Nothing leaves the page.
2. **Score** — Five phases of creation (Conception, Research, Drafting, Refinement,
   Production), each declared on a five-level scale of AI involvement
   (None → Consulted → Collaborated → Delegated → Autonomous), weighted by each
   phase's share of authorship. `human = 100 − Σ wᵢ·(levelᵢ/4)`.
3. **Seal** — One click signs the score, phase ledger and observed evidence with an
   Ed25519 key that only your browser holds, producing a portable `PRV1.…` token.
4. **Verify** — The [verifier](/verify) checks the signature *and recomputes the
   score from the sealed ledger*, so an inflated score fails even with a valid
   signature. Optionally hash-checks the content itself.

## Coverage and attestation grades

A declaration is only as good as what was witnessed. Every certificate seals a
**coverage record** — how many seconds of the session the tracker observed vs.
how many it was blind to — and the score is computed as:

```
human = coverage × declared + (1 − coverage) × 50
```

**Unobserved time is scored 50/50 human/AI.** Closing the tracker mid-session
doesn't produce a clean 100%-human stamp; it produces a degraded score and a
visible gap. Each certificate carries an attestation grade, sealed and
tamper-proof like everything else:

- **Grade A** — ≥90% observed **under full transparency** (Studio, or
  companion + the extension's deep mode). Less transparency caps the grade:
- **Grade B** — partially observed, or fully observed at the standard tier
- **Grade C** — <30% observed, no sensors, or declaration-only

Transparency is tiered and opt-in. The deeper the observation you grant, the
stronger the certificate you can earn — and without full transparency the top
grade is simply not available, by design.

## Deep observation (opt-in) and what it sees

Enabling **Deep observation** in the extension popup unlocks usage-nature
signals — the difference between researching with AI and having it write:

- **Prompt intent**, classified locally on the page (asking vs. generating vs.
  refining) — the prompt text is discarded; only the category and size relay.
- **Paste-ins to AI** (your draft going in = refinement use).
- **Copy→paste correlation**: AI text copied out that reappears as a paste
  into a creation tool is recorded as *AI text confirmed entering the work* —
  the strongest drafting signal, and it can't be earned by time-on-site alone.

## Privacy retention

Behavioral detail (which app, which site, when) is auto-deleted once it has
served its purpose: after the work it fed is sealed and an **adaptive horizon**
passes (2× your longest observed project span, 14–180 days), detail is folded
into anonymous totals. The cardinal rule: **nothing an unsealed work might
still need is ever deleted** — months-long projects keep their evidence until
sealed. "Erase all tracked data" in the companion panel deletes everything
immediately.

In the Studio, time spent away from the tab is unobserved. In the Companion,
quitting the app mid-session comes back as recorded unobserved time on relaunch
(the session ledger persists on disk).

## The defense stack

Each known evasion leaves a visible mark instead of a clean stamp:

| Evasion | Counter |
|---|---|
| Close the tracker, use AI, stamp later | Gaps recorded; unobserved time scored 50/50; grade drops |
| Retype AI output by hand | Keystroke cadence analysis — steady, pause-free, correction-free rhythm is flagged as transcription-like, in the Studio and on the certificate |
| Use AI outside the Studio's sight | Companion orchestration: ambient AI time and AI-site copies are merged into the certificate; conversely, companion-vouched time keeps Grade A when you leave the tab |
| Stamp someone else's finished work | `contentChars` is sealed; verifiers see what share of the artifact was witnessed arriving and warn under 50% |
| Hide AI parts inside a blended work | Multi-part verification: one seal per slide/part, roll-up weighted by size, grade set by the weakest part |
| Inflate the score, ratio, or grade | Verifiers recompute everything from the sealed manifest; any mismatch rejects |
| "Trust this site" | The full format is specified at `/format`, and a standalone CLI reference verifier ships in-repo: `npm run build:cli && node bin/provenance.cjs verify <token>` |

What no self-attestation system can stop: a second device (read AI output on a
phone, compose from it). Cadence analysis makes verbatim retyping visible, but a
paraphrasing human with an off-screen source is indistinguishable from a thinking
human — by design, we say so rather than pretend otherwise.

A score travels alone (the badge: `/api/badge?c=<token>`) or with the full ledger of
who did what (the certificate) — the creator chooses how much detail to share.

## What a valid seal proves

- The record is exactly what the keyholder sealed; any alteration breaks it.
- The score is honestly computed from the declared ledger.
- The content, if checked, is byte-for-byte what was sealed.

**It does not prove** who holds the key, or that the declarations are true — that's
why the observed evidence ships alongside them, and why the `PRV1` format is designed
as the contract a future identity/zero-knowledge layer plugs into.

## Provenance Companion (macOS menu-bar app)

The ambient version of the same idea: an app that quietly shadows how you work and
surfaces only at the moment of sharing. It lives in your menu bar showing your live
session score (`◐ 97%`), and observes two signals that need **no invasive permissions**:

- **Where your time goes** — which app is frontmost (AI tools vs. creation tools vs.
  other), polled via `lsappinfo`, idle time excluded.
- **Clipboard provenance** — text copied while an AI app is frontmost is recorded as
  AI-authored characters entering your work.

When you're about to send or post, the artifact is on your clipboard — click the tray,
review the inferred phase ledger (inference proposes, you declare; evidence ships
regardless), and **Stamp what's on my clipboard**. The exact bytes are hashed and
sealed into the same `PRV1` token, which the web verifier checks like any other.
No keystrokes are recorded, and nothing leaves your Mac until you stamp.

```bash
cd companion
npm install
npm start      # builds and launches the menu-bar app (look for ◐ 100% in the tray)
```

### Browser extension

Browsers are opaque to the companion (it sees "Google Chrome", not the site).
The extension in `extension/` fixes that: on classified sites it reports the
active tab's category (claude.ai → AI time, docs.google.com → creation time)
and the size of anything you copy there, relayed only to the companion's
loopback ingest endpoint. Load it unpacked in Chrome via `chrome://extensions`;
for Safari, convert with `xcrun safari-web-extension-converter extension/`
(see `extension/README.md`).

Shipped since v1: keystroke cadence analysis in the Studio (composition vs
transcription), per-part sealing for decks and multi-section works ("Seal &
start next part" + roll-up verification), send-moment nudges in the Companion
(a sizable copy from a creation app offers the stamp), QR codes on every seal
for phone-side verification, and Studio↔Companion orchestration (vouched
coverage + ambient evidence). Still deferred: OS-level keystroke cadence in
the Companion (needs Accessibility — opt-in only, by design).

## Development

```bash
npm install
npm run dev    # http://localhost:3000
npm test           # core library: scoring, signing, tamper detection, fuzzing
npm run e2e:web    # browser gauntlet against a running server (10 checks total
npm run e2e:companion  #   across both, incl. the quit-and-relaunch evasion)
npm run build
```

The portable core lives in `lib/provenance/` (manifest schema, scoring engine,
canonical serialization, certificate sign/verify) — pure TypeScript with no React
or Next.js dependency, so a browser extension or native "shadow" tracker can emit
the same certificates. Design spec: `docs/superpowers/specs/`.
