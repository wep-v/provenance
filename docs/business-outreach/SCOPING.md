# Small-Business Website Outreach System — Scoping Document

Status: **Planning.** Nothing is built yet. This document captures the agreed
business flow, the system architecture that implements it, the platform
constraints that reshape parts of the original plan, and the checklist of
credentials/accounts the owner must provide before autonomous builds can start.

## Business flow (sequential)

1. **Research** — town by town across the US (starting with Nantucket, MA),
   find every small business, determine whether it has a website, capture
   contact info and business type, and score each business on (a) need for a
   new/updated site and (b) likely willingness to pay.
2. **Prioritize** — maintain a continuously growing, daily-updated,
   priority-ordered lead list. Town selection itself is prioritized toward
   affluent, seasonal, small-business-dense markets.
3. **Prototype** — the top 5 businesses on the list always have a live
   prototype site deployed to Vercel on a stock `*.vercel.app` domain, with
   screenshots captured. When a business leaves the top 5, the next business
   is promoted and automatically gets a prototype.
4. **Sell** — an iOS app (sideloaded via Xcode, no App Store) shows the
   priority list. Tapping a business reveals a full sales dossier. A phone
   button launches the native dialer; an email button sends a tailored email
   with embedded prototype screenshots.
5. **Track** — after a call, the app asks for the outcome. Thumbs up moves
   the business to the active-leads list and arms a follow-up email
   ("great connecting, let's hop on a Zoom…"). Thumbs down archives it.
   No answer keeps the cold-outreach email armed.

## Platform reality checks (changes from the original plan)

1. **Data source: Google Places API, not map scraping.** Apple Maps offers no
   way to enumerate a town's businesses (MapKit search is rate-limited,
   metadata-sparse, and its license forbids storing results). Scraping the
   Google Maps UI violates Google's ToS and is slow/brittle. The Places API
   legitimately returns name, category, phone, website URL (or absence),
   address, rating, and review count for a few dollars per town sweep.
   Computer-use browsing is still used for *enrichment*: visiting each
   business's real website to judge quality and extract pain points.
2. **iOS cannot report call duration.** Apps are sandboxed from the system
   call log, so "connected if > 20s" cannot be automated. Instead, on return
   to the app after a call, it prompts: **Reached them 👍 / Reached them 👎 /
   No answer** — which drives the same state machine.
3. **Cold email must not come from a personal Gmail.** A dedicated outreach
   domain with SPF/DKIM/DMARC, warmed up gradually (10–30/day at first), is
   required for deliverability and to protect the personal account. CAN-SPAM
   requires a physical mailing address and unsubscribe mechanism in every
   commercial email.
4. **"Willingness to pay" is inferred from proxies:** no website; visibly
   outdated site (no SSL, not mobile-responsive, dead links, legacy
   builders); high review count + strong rating (busy, has revenue);
   high-margin categories (restaurants, contractors, salons, charters/tours);
   affluent or seasonal-tourist markets. Weights get tuned against actual
   call outcomes over time.

## Architecture

| Component | Tech | Role |
|---|---|---|
| Research engine | Scheduled worker (Vercel cron or GitHub Action) + Places API + Claude API | Sweep towns, enrich via website visits, write dossiers, score priority |
| Database | Supabase Postgres | Businesses, scores, dossiers, prototypes, call/email history, pipeline state |
| Prototype factory | Claude API + Vercel API + Playwright | Generate a real site per top-5 business, deploy to `*.vercel.app`, screenshot |
| API layer | Next.js on Vercel | Serves the app; triggers email sends; promotes list on state changes |
| iOS app | SwiftUI, sideloaded via Xcode | Priority list, dossier view, call button, context-aware email button, outcome prompt |
| Email engine | Resend (or Gmail API on outreach domain) | Claude-drafted, per-business cold/follow-up emails with embedded screenshots |

Pipeline states: `researched → queued → prototyped → called → lead | archived`.

## Manual unlocks required (blocking order)

1. **Google Cloud account, billing enabled, Places API key** — blocks all
   research.
2. **Vercel access** — Vercel MCP server connection, or a personal access
   token + team/scope name, to create projects and deploy prototypes
   programmatically.
3. **Anthropic API key** — scheduled autonomous stages (research, scoring,
   drafting, prototyping) run outside interactive sessions.
4. **Supabase account** — project URL + service-role key (or opt for Vercel
   Postgres instead).
5. **Apple Developer setup** — $99/yr Developer Program recommended (free
   Apple ID works but installs expire every 7 days); Xcode on the owner's
   Mac; Developer Mode enabled on the iPhone. Build/install runs on the
   owner's machine.
6. **Outreach domain + email provider** — buy a domain; Google Workspace or
   Resend/SendGrid with the domain verified; DNS records for SPF/DKIM/DMARC.
7. **CAN-SPAM identity** — legal business name, physical mailing address,
   footer phone number.
8. **Repo decision** — this repo hosts an unrelated project; default is a
   new dedicated repo (owner creates it or grants creation access).
9. **Optional (later)** — Twilio for a local 508 caller-ID or call logging.
   Not needed for v1; note Massachusetts is two-party consent — no call
   recording without permission.

## Compliance notes

- **Email:** CAN-SPAM — accurate subject lines, physical address,
  functioning unsubscribe honored promptly.
- **Calls:** B2B calls are largely exempt from the FTC Do-Not-Call registry
  (which covers consumers), but keep an internal do-not-contact list and
  honor opt-outs immediately.
- **Data:** Google Places data has caching restrictions (place IDs are
  storable; most fields have limited cache windows). Long-lived dossier
  content should come from the business's own public website and the
  system's own analysis, not cached Places fields.
- **Prototype content:** prefer content/photos from the business's own
  public site (being pitched back to the owner) or placeholders; avoid
  third-party imagery.

## Build order once unlocks land

1. Schema + Supabase setup; Nantucket sweep end-to-end (research → scored
   list) to validate the scoring proxies.
2. API layer + iOS app MVP (list, dossier, call button, outcome prompt).
3. Prototype factory for the top 5 + screenshot capture.
4. Email engine (cold + follow-up templates, domain warm-up).
5. Daily town-expansion cron + list replenishment automation.
