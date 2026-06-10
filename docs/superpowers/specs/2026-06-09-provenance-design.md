# Provenance — Human/AI Authenticity Tracker — Design

**Date:** 2026-06-09
**Status:** Approved for implementation (autonomous session; user gave standing direction to build the vision)

## Problem

As AI-generated content becomes indistinguishable from human work, recipients of any
creative artifact — an email, an essay, a video script — have no way to know how much
of it a human actually made. The raw impetus: track *how, when, and what* AI was used
for during creation, compute a transparent Human/AI split score, and let the creator
attach that score (with optional detail) to whatever they share.

## Product

**Provenance** — "Proof of human." A web application with three surfaces and a
portable certificate format at its core.

### 1. Core library (`lib/provenance/`) — pure TypeScript, unit-tested

- **Manifest schema.** A C2PA-inspired record of a work's creation:
  - work metadata (title, kind, content hash, created-at)
  - five **phases**: Conception, Research, Drafting, Refinement, Production
  - each phase: an **AI involvement level** 0–4
    (0 None · 1 Consulted · 2 Collaborated · 3 Delegated · 4 Autonomous)
    plus optional notes and which tools were used
  - **evidence**: observed session signals (typed chars, pasted chars, paste events,
    active duration, AI-assist invocations)
- **Scoring engine.** Each phase has a default weight reflecting its share of
  authorship (Conception 20, Research 10, Drafting 40, Refinement 20, Production 10).
  Phases marked not-applicable redistribute weight proportionally.
  `human = 100 − Σ wᵢ·(levelᵢ/4)`. Score maps to a tier:
  95–100 **Handmade**, 75–94 **Human-led**, 40–74 **Collaborative**,
  10–39 **AI-led**, 0–9 **AI-made**.
- **Certificate.** Manifest + score canonically serialized, hashed (SHA-256),
  signed with **Ed25519** (Web Crypto), encoded as a compact base64url token
  (`PRV1.<payload>.<signature>`). Self-contained: embeds the signing public key, so
  verification works offline with no database. Verification checks structure,
  signature, score recomputation (the score must match the manifest — you can't
  inflate it), and content hash if the content is supplied. Key *identity* trust
  (who owns the key) is explicitly out of scope and stated honestly in the UI —
  that is the slot a ZK/registry layer fills later.

### 2. Studio (`/studio`)

The live demonstration of "tracking the work as it happens":

- A writing surface that observes real signals: keystrokes typed vs. characters
  pasted, paste events, active time.
- A built-in **AI assistant drawer** (canned, deterministic — no API key needed)
  for brainstorm/research/draft assists; using it records assist events into evidence
  and nudges the corresponding phase's declared level.
- A **phase ledger** panel where the creator declares each phase's AI level
  (pre-populated from observed signals, adjustable — declaration stays honest because
  evidence ships alongside it).
- A live **Human score dial** that updates as you work.
- **Seal** → generates the signed certificate, shows the token, copy/share link to
  the verify page.

### 3. Verify (`/verify`, `/verify?c=<token>`)

Paste a token (or arrive via link) → signature check → a "receipt" view:
big score + tier, per-phase breakdown bars, evidence panel, key fingerprint,
tamper warning on any failure. Works entirely client-side.

### 4. Badge (`/api/badge?c=<token>`)

SVG badge rendering the score + tier for embedding in emails/READMEs, linking to
the verify page.

### 5. Landing (`/`)

Jobs-grade narrative page: the problem, the score, the spectrum of tiers, how it
works (Track → Score → Seal → Verify), honest "what this does and doesn't prove"
section, CTAs into Studio and Verify.

## Architecture

- Next.js 15+ App Router, TypeScript, Tailwind. No database, no auth, no env vars.
- Signing key: ephemeral per-browser keypair generated client-side via Web Crypto
  and kept in localStorage — the creator signs their own work (right trust shape:
  the *creator* attests; the platform doesn't need custody).
- All scoring/signing/verifying logic lives in `lib/provenance/` with Vitest tests;
  UI components consume it.

## Error handling

- Verify: every failure mode distinct — malformed token, bad signature, score/manifest
  mismatch, content-hash mismatch — each with a clear human explanation.
- Studio: seal disabled until there is content; evidence/declaration divergence is
  surfaced (e.g., large paste but "Drafting: None" → warning chip), never blocked —
  transparency over enforcement.

## Testing

Vitest unit tests for: score math (weights, redistribution, clamps, tiers),
canonical serialization stability, sign→verify round-trip, tamper detection
(payload edit, signature edit, score inflation), token encode/decode edge cases.

## Out of scope (honest stand-ins noted in UI)

Real ZK proofs, OS-level shadow tracking, key-identity registry, browser extension.
The certificate format is the contract those future layers plug into.
