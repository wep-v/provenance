/**
 * Web E2E gauntlet — drives the real app in headless Chromium.
 *
 *   npm run e2e:web        (server must be running; default http://localhost:4100,
 *                           override with PRV_BASE)
 *
 * Covers: seal → verify round-trip, tamper rejection, coverage/grade rules
 * (tab-hidden time), cadence transcription flag, multi-part roll-up.
 */
import { chromium } from "playwright";

const BASE = process.env.PRV_BASE ?? "http://localhost:4100";
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });

async function freshStudio() {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/studio`);
  await page.waitForTimeout(1200);
  return page;
}

async function typeAndSeal(page, title, text, delay = 25) {
  const ta = page.locator("textarea").first();
  await ta.click();
  await ta.pressSequentially(text, { delay });
  await page.fill('input[placeholder="Title of this work"]', title);
  await page.waitForTimeout(600);
  await page.click('button:has-text("Seal this work")');
  await page.waitForSelector("text=Certificate token");
  return (await page.locator("p.break-all").innerText()).trim();
}

// 1. Seal → verify round-trip (fresh context = no shared state)
{
  const page = await freshStudio();
  const token = await typeAndSeal(page, "Round trip", "Written by hand for the gauntlet, briefly.");
  const v = await ctx.newPage();
  await v.goto(`${BASE}/verify?c=${encodeURIComponent(token)}`);
  await v.waitForSelector("text=Certificate of provenance", { timeout: 8000 });
  const grade = await v.locator("text=/GRADE [ABC] ·/").first().innerText();
  check("seal → verify round-trip", true, grade.split("·")[0].trim());
  check("round-trip is Grade A (continuous observation)", grade.includes("GRADE A"));

  // 2. Tamper rejection
  const bad = token.slice(0, -4) + (token.endsWith("AAAA") ? "BBBB" : "AAAA");
  await v.goto(`${BASE}/verify?c=${encodeURIComponent(bad)}`);
  await v.waitForSelector("text=FAILURE CODE", { timeout: 8000 });
  check("tampered token rejected", (await v.locator("text=FAILURE CODE").innerText()).includes("BAD-SIGNATURE"));
  await page.close();
  await v.close();
}

// 3. Coverage: hidden-tab time degrades grade and score
{
  const page = await freshStudio();
  const ta = page.locator("textarea").first();
  await ta.click();
  await ta.pressSequentially("Coverage scenario text.", { delay: 20 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(1200);
  const warned = (await page.locator("text=away from this tab").count()) > 0;
  const live = await page.locator("text=/GRADE [ABC] · DECLARED/").innerText();
  check("hidden-tab time warned and degrades grade", warned && !live.includes("GRADE A"), live);
  await page.close();
}

// 4. Cadence: steady retype flagged as transcription
{
  const page = await freshStudio();
  const text = "Steady transcription of prepared text for the cadence detector to inspect carefully. ".repeat(6).slice(0, 450);
  const ta = page.locator("textarea").first();
  await ta.click();
  await ta.pressSequentially(text, { delay: 55 });
  await page.waitForTimeout(1500);
  check("transcription rhythm flagged", (await page.locator("text=resembles transcribing").count()) > 0);
  await page.close();
}

// 5. Multi-part: seal two parts, roll-up verifies
{
  const page = await freshStudio();
  await typeAndSeal(page, "Part one", "First part, fully handmade content here.");
  await page.click('button:has-text("Seal & start next part")');
  await page.waitForTimeout(400);
  await typeAndSeal(page, "Part two", "Second part, also written by hand now.");
  await page.click('button:has-text("Seal & start next part")');
  await page.waitForTimeout(400);
  const link = await page.locator('a:has-text("Verify all together")').getAttribute("href");
  await page.goto(BASE + link);
  await page.waitForSelector("text=Multi-part work · roll-up", { timeout: 8000 });
  const roll = (await page.locator("text=/\\d+% human/").first().innerText()).replace(/\n/g, " ");
  check("multi-part roll-up verifies", roll.includes("2/2 parts valid"), roll);
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
