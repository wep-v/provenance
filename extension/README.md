# Provenance Extension

Site-level eyes for the Provenance Companion. Browsers are opaque from the
outside — the companion can only see "Google Chrome", not whether you're in
Claude or Google Docs. This extension supplies the missing signal:

- While a **classified site** is the active tab, it heartbeats the site's
  category (AI tool vs. creation tool) to the companion.
- When you **copy text on a classified site**, the copy's size and source are
  reported — text copied from claude.ai becomes "AI text in" on the ledger.

Everything goes to `http://127.0.0.1:48217` (the companion on this machine)
and nowhere else. Unclassified sites have no content script and are invisible
to the extension; the companion books that time as `other`.

## Install — Chrome (and Chromium-family: Brave, Arc, Edge)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. **Load unpacked** → select this `extension/` directory

The popup shows the companion link status. Start the companion
(`cd companion && npm start`) for events to land.

## Install — Safari

Safari runs the same WebExtension code, packaged through Xcode:

```bash
xcrun safari-web-extension-converter extension/ --project-location /tmp/prv-safari --app-name "Provenance Extension"
```

Open the generated Xcode project, run it once, then enable the extension in
Safari → Settings → Extensions (you may need to allow unsigned extensions in
the Develop menu while testing).

## Site registry

`classifier.js` holds the AI and creation site lists, and must stay in sync
with the `content_scripts.matches` array in `manifest.json`. Both are covered
by the unit tests in `companion/src/__tests__/companion.test.ts`.
