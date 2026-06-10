# Provenance Companion — ambient macOS tracker — Design

**Date:** 2026-06-09
**Status:** Approved for implementation (continuation of the user's directive: a
downloadable app that shadows all device activity and offers a stamp at the moment
of sharing).

## Problem

The web Studio only sees work done inside it. The vision is an app you install
once that quietly understands how you work across the whole machine, and surfaces
exactly once — right before you post/send — to offer a humanness stamp.

## Platform reality (stated honestly, also in-app)

- Mobile OS sandboxing forbids cross-app tracking; the desktop is the viable host.
- v1 uses only signals available **without privacy-invasive permissions**:
  1. **Frontmost app** (polled via `lsappinfo`, no Accessibility needed) →
     a time ledger split across categories: AI tools / creation tools / other.
  2. **Clipboard provenance** (Electron clipboard polling) → text copied while an
     AI app is frontmost is recorded as AI-authored characters entering the work;
     copies from creation apps are human-authored characters.
- Keystroke counting, browser-tab URLs, per-window titles all require
  Accessibility/Screen-Recording permissions → explicitly deferred to a v2 opt-in.

## Product

An Electron **menu-bar app** (`companion/` in this repo). No dock icon. The tray
title shows the live session score (e.g. `⬤ 86%`). Clicking opens a small panel —
the *stamp moment*:

- **Session ledger**: active time by category (AI / creation / other), AI-copied
  vs human-copied characters, copy events, session start; Reset button.
- **Inferred split**: suggested per-phase AI levels derived from the ledger by
  pure, unit-tested rules (see below), shown with the familiar split bar. The user
  can adjust every phase — inference proposes, the human declares, evidence ships
  regardless.
- **Stamp what's on my clipboard**: at sharing time the artifact is on the
  clipboard. One click hashes the clipboard text, builds the manifest
  (declarations + ledger evidence), signs it with a companion-held Ed25519 key
  (same `PRV1` format), and copies token + verify link back to the clipboard for
  pasting alongside the post/email. Certificates verify on the existing web
  verifier — companion and web are one system.

## Architecture

- `companion/src/registry.ts` — app-name → category (`ai` / `creation` / `other`)
  classification table + matcher. Pure.
- `companion/src/ledger.ts` — session ledger: time accumulation per category,
  clipboard events with source category and char counts. Pure, tested.
- `companion/src/inference.ts` — ledger → suggested `PhaseDeclarations`:
  - drafting: AI-copied chars > 400 → L3; > 0 → L2; else AI time share > 30% → L2,
    > 5% → L1, else L0.
  - research: AI time share > 5% → L1 (> 25% → L2).
  - refinement: AI-copied chars > 0 but ≤ 400 → max(L1, current).
  - conception/production: left L0 — no observable signal; user declares.
  Pure, tested.
- `companion/src/main.ts` — Electron main: tray + hidden panel window, 2 s
  frontmost-app poller (`lsappinfo front`), 1.5 s clipboard poller (hash-compare
  to detect new copies), IPC: state snapshots, seal-clipboard, reset.
- `companion/src/preload.ts` + `renderer/` — panel UI in the established paper /
  vermillion / steel design language.
- Signing: reuses `lib/provenance` verbatim (esbuild bundles it); keypair stored
  in `userData/keypair.json` (pkcs8) — created on first stamp.
- Evidence mapping into the PRV1 `Evidence` shape: `typedChars` := human-app
  copied chars, `pastedChars` := AI-app copied chars, `pasteEvents` := AI copy
  events, `activeSeconds` := session active time, `aiAssists` := one entry per AI
  copy event. The verifier renders these labels generically.

## Error handling

- `lsappinfo` failure → category `other`, no crash; poll continues.
- Empty clipboard at stamp time → inline "nothing to stamp" message.
- Key file corrupt → regenerate (new identity), note shown.

## Testing

Vitest (root config picks up `companion/src/__tests__`): registry matching,
ledger accumulation/reset, inference thresholds and monotonicity, evidence
mapping. Electron shell verified by launching via Playwright's Electron driver
(panel renders, ledger ticks, stamp produces a token verifiable by
`lib/provenance.verifyCertificate`).

## Out of scope (v2+)

Keystroke counts (Accessibility opt-in), browser tab/URL awareness, per-slide
PowerPoint stamps (PRV1 already supports per-artifact `kind` + content hash —
one certificate per slide is a packaging feature), auto-detection of compose/send
moments, Windows/Linux trays, app packaging/signing for distribution.
