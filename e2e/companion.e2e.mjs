/**
 * Companion E2E — drives the real Electron menu-bar app.
 *
 *   npm run e2e:companion   (web server must be running for cross-verification;
 *                            builds companion first via the npm script)
 *
 * Covers: stamp → web cross-verification, extension ingest, the
 * quit-and-relaunch evasion (gap → unobserved time → degraded grade).
 */
import { _electron } from "playwright";

const BASE = process.env.PRV_BASE ?? "http://localhost:4100";
const OPTS = {
  executablePath:
    new URL("../companion/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron", import.meta.url).pathname,
  args: ["companion"],
  cwd: new URL("..", import.meta.url).pathname,
  env: {
    ...process.env,
    PROVENANCE_VERIFY_URL: BASE,
    // Isolated data dir: tests never pollute the user's real session/stamps.
    PROVENANCE_USER_DATA: "/tmp/prv-e2e-userdata",
  },
};
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
};

// Run 1: clean stamp + extension-copy ingest
let app = await _electron.launch(OPTS);
let page = await app.firstWindow();
await page.waitForSelector("#stamp");
await page.evaluate(() => window.companion.reset());
await page.waitForTimeout(4000);

await fetch("http://127.0.0.1:48217/event", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ type: "copy", category: "ai", site: "claude.ai", chars: 500 }),
});
await page.waitForTimeout(1000);
let state = await page.evaluate(() => window.companion.getState());
check("extension copy ingested", state.summary.aiCopiedChars === 500);

await app.evaluate(({ clipboard }) => clipboard.writeText("Companion gauntlet content."));
await page.waitForTimeout(2200);
await page.fill("#title", "Gauntlet");
await page.click("#stamp");
await page.waitForSelector("#result .token", { timeout: 8000 });
const token = (await page.locator("#result .token").innerText()).trim();
const svg = await (await fetch(`${BASE}/api/badge?c=${encodeURIComponent(token)}`)).text();
check("stamp cross-verifies on web", !svg.includes("SEAL INVALID"), svg.match(/\d+% human/)?.[0]);
await app.close();

// Run 2: the quit-and-relaunch evasion must surface as unobserved time
await new Promise((r) => setTimeout(r, 18000));
app = await _electron.launch(OPTS);
page = await app.firstWindow();
await page.waitForSelector("#stamp");
await page.waitForTimeout(3000);
state = await page.evaluate(() => window.companion.getState());
check(
  "quit-and-relaunch gap recorded as unobserved",
  state.summary.unobservedSeconds >= 15,
  `${state.summary.unobservedSeconds}s unobserved, grade ${state.score.grade}`,
);
check("gap degrades the grade below A", state.score.grade !== "A");
await page.evaluate(() => window.companion.reset());
await app.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
