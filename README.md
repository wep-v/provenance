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

A score travels alone (the badge: `/api/badge?c=<token>`) or with the full ledger of
who did what (the certificate) — the creator chooses how much detail to share.

## What a valid seal proves

- The record is exactly what the keyholder sealed; any alteration breaks it.
- The score is honestly computed from the declared ledger.
- The content, if checked, is byte-for-byte what was sealed.

**It does not prove** who holds the key, or that the declarations are true — that's
why the observed evidence ships alongside them, and why the `PRV1` format is designed
as the contract a future identity/zero-knowledge layer plugs into.

## Development

```bash
npm install
npm run dev    # http://localhost:3000
npm test       # core library: scoring, signing, tamper detection
npm run build
```

The portable core lives in `lib/provenance/` (manifest schema, scoring engine,
canonical serialization, certificate sign/verify) — pure TypeScript with no React
or Next.js dependency, so a browser extension or native "shadow" tracker can emit
the same certificates. Design spec: `docs/superpowers/specs/`.
