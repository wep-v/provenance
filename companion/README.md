# Provenance Companion

The ambient surface: a macOS menu-bar app that quietly observes how you work
and surfaces at the moment of sharing. The tray shows your live session score
(`◐ 97%`); clicking it opens the stamp panel.

```bash
npm install
npm start          # builds and launches; look for ◐ in the menu bar
```

## What it observes (no invasive permissions)

- **Frontmost app time** via `lsappinfo` — AI tools vs. creation tools vs. other;
  idle time excluded (`powerMonitor`).
- **Clipboard provenance** — text copied while an AI app is frontmost counts as
  AI-authored characters entering your work.
- **Browser sites** via the extension in `../extension` (optional): per-site
  category and AI-site copies arrive on the loopback ingest server
  (`127.0.0.1:48217`). Without it, browser time books as `other`.

No keystrokes are recorded. Nothing leaves the Mac until you stamp.

## Coverage honesty

The session ledger persists to disk (`userData/session.json`). Quitting the app
mid-session does not erase the session — the gap returns as recorded
**unobserved time**, scored 50/50 human/AI and reflected in the attestation
grade. Reset the session from the panel to start a fresh ledger.

## The stamp moment

Copy the finished work, click the tray (or the "About to send this?"
notification that appears after a sizable copy from a creation app), review the
inferred phase ledger, and **Stamp what's on my clipboard**. The exact bytes are
hashed and signed into a `PRV1` token verifiable at the web verifier, by the
CLI (`node ../bin/provenance.cjs verify …`), or by any implementation of the
spec at `/format`.

## Orchestration

The Studio (web) polls `GET http://127.0.0.1:48217/state` and merges this
companion's ambient delta into its own certificates: time away from the Studio
tab becomes companion-vouched (observed), and AI activity elsewhere on the
machine ships as sealed ambient evidence.
