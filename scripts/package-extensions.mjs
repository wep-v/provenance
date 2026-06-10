/**
 * Builds per-browser extension packages into public/downloads/ so the
 * website can serve them directly:
 *
 *   provenance-extension-chromium.zip  — Chrome, Brave, Edge, Arc (MV3, service worker)
 *   provenance-extension-firefox.zip   — Firefox (MV3, background scripts, gecko id)
 *
 * Safari is generated separately via safari-web-extension-converter (Xcode).
 *
 *   node scripts/package-extensions.mjs
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "extension");
const out = join(root, "public", "downloads");
const work = join(root, ".ext-build");

mkdirSync(out, { recursive: true });
rmSync(work, { recursive: true, force: true });

const FILES = ["classifier.js", "intent.js", "content.js", "background.js", "popup.html", "popup.js"];

function stage(name, transformManifest) {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  for (const f of FILES) cpSync(join(src, f), join(dir, f));
  const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(transformManifest(manifest), null, 2));
  const zip = join(out, `provenance-extension-${name}.zip`);
  rmSync(zip, { force: true });
  execSync(`cd "${dir}" && zip -qr "${zip}" .`);
  console.log(`built ${zip}`);
}

// Chromium family: the source manifest as-is.
stage("chromium", (m) => m);

// Firefox: MV3 but event-page background (no service workers) + gecko id.
stage("firefox", (m) => ({
  ...m,
  background: { scripts: ["background.js"] },
  browser_specific_settings: {
    gecko: { id: "extension@provenance-proof-of-human.app", strict_min_version: "115.0" },
  },
}));

rmSync(work, { recursive: true, force: true });
