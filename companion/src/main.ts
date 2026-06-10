import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  nativeImage,
  Notification,
  powerMonitor,
  shell,
  Tray,
} from "electron";
import { exec } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  computeSealedScore,
  createSigningKeypair,
  exportPrivateKey,
  hashContent,
  importKeypair,
  issueCertificate,
  type Manifest,
  type PhaseDeclarations,
  type SigningKeypair,
} from "../../lib/provenance";
import { categorize, isBrowser, type AppCategory } from "./registry";
import {
  addCopy,
  addObserved,
  addPrompt,
  addTime,
  addUnobserved,
  emptyLedger,
  summarize,
  type SessionLedger,
} from "./ledger";
import { inferPhases, toEvidence } from "./inference";
import { adaptiveHorizonDays, pruneLedger, type StampRecord } from "./retention";

const execAsync = promisify(exec);

// Tests and secondary instances must not touch the user's real session,
// keys, or stamp history.
if (process.env.PROVENANCE_USER_DATA) {
  app.setPath("userData", process.env.PROVENANCE_USER_DATA);
}

const APP_POLL_MS = 2000;
const CLIP_POLL_MS = 1500;
const IDLE_CUTOFF_S = 10;
/** Gaps longer than this between heartbeats count as unobserved time. */
const GAP_GRACE_S = 15;
const INGEST_PORT = 48217;
const VERIFY_BASE = process.env.PROVENANCE_VERIFY_URL ?? "https://authenticity-ruby.vercel.app";

let tray: Tray | null = null;
let panel: BrowserWindow | null = null;
let ledger: SessionLedger = emptyLedger(new Date().toISOString());
let frontApp = "";
let lastClipboard = "";
let suppressNextClipboard = false;
let lastExtensionBeat = 0;
let extensionDeepSeen = false;
/** Most recent AI-sourced copy (clipboard or extension) — correlation target. */
let lastAiCopy: { chars: number; at: number } | null = null;
let lastStampNudge = 0;

/** A paste matching a recent AI copy-out in size and time is AI text
 * confirmed entering the work — the strongest drafting signal we have. */
const CORRELATE_WINDOW_MS = 90_000;

function correlatesWithAiCopy(chars: number): boolean {
  if (!lastAiCopy) return false;
  if (Date.now() - lastAiCopy.at > CORRELATE_WINDOW_MS) return false;
  return Math.abs(chars - lastAiCopy.chars) <= Math.max(20, lastAiCopy.chars * 0.1);
}

function activeSensors(): string[] {
  const sensors = ["companion"];
  if (Date.now() - lastExtensionBeat < 6000) sensors.push("extension");
  if (extensionDeepSeen) sensors.push("extension.deep");
  return sensors;
}

/** The share moment: a sizable copy from a creation tool usually means the
 * work is about to be sent. Surface once, quietly — never block. */
const NUDGE_MIN_CHARS = 200;
const NUDGE_COOLDOWN_MS = 120_000;

function maybeNudgeStamp(appName: string, chars: number) {
  if (chars < NUDGE_MIN_CHARS) return;
  if (Date.now() - lastStampNudge < NUDGE_COOLDOWN_MS) return;
  if (!Notification.isSupported()) return;
  lastStampNudge = Date.now();
  const note = new Notification({
    title: "About to send this?",
    body: `${chars.toLocaleString()} characters copied from ${appName}. Click to attach your humanness stamp.`,
    silent: true,
  });
  note.on("click", () => {
    if (panel && !panel.isVisible()) togglePanel();
  });
  note.show();
}

/* ------------------------------------------------ session persistence
 * The ledger survives restarts on purpose: quitting the companion mid-
 * session doesn't erase the session — the time it was closed comes back
 * as recorded unobserved time, scored 50/50. */

function sessionFile() {
  return join(app.getPath("userData"), "session.json");
}

function persistSession() {
  try {
    writeFileSync(sessionFile(), JSON.stringify({ ledger, lastHeartbeat: Date.now() }));
  } catch {
    // Disk hiccup: skip this beat, try again next tick.
  }
}

function restoreSession() {
  try {
    const stored = JSON.parse(readFileSync(sessionFile(), "utf8")) as {
      ledger: SessionLedger;
      lastHeartbeat: number;
    };
    ledger = { ...emptyLedger(stored.ledger.startedAt), ...stored.ledger };
    const gapSeconds = (Date.now() - stored.lastHeartbeat) / 1000;
    if (gapSeconds > GAP_GRACE_S) {
      ledger = addUnobserved(
        ledger,
        Math.round(gapSeconds),
        new Date(stored.lastHeartbeat).toISOString(),
      );
    }
  } catch {
    // No prior session — fresh ledger.
  }
}

/* ------------------------------------------------ privacy retention
 * Behavioral detail that already fed a sealed work is folded into anonymous
 * aggregates once it ages past an adaptive horizon (2x the longest observed
 * project span). Detail for unsealed work is never deleted. */

function stampsFile() {
  return join(app.getPath("userData"), "stamps.json");
}

function readStamps(): StampRecord[] {
  try {
    return JSON.parse(readFileSync(stampsFile(), "utf8")) as StampRecord[];
  } catch {
    return [];
  }
}

function recordStamp(detail?: { title: string; human: number; grade: string; kind: string }) {
  const stamps = readStamps();
  stamps.push({
    at: new Date().toISOString(),
    sessionStartedAt: ledger.startedAt,
    ...detail,
  });
  try {
    writeFileSync(stampsFile(), JSON.stringify(stamps.slice(-200)));
  } catch {
    // Non-fatal: retention falls back to the minimum horizon.
  }
}

function runRetention() {
  const stamps = readStamps();
  const lastSeal = stamps.length ? stamps[stamps.length - 1].at : null;
  const before = ledger.copies.length + ledger.prompts.length + ledger.aiTextIntoWork.length;
  ledger = pruneLedger(ledger, Date.now(), lastSeal, adaptiveHorizonDays(stamps));
  const after = ledger.copies.length + ledger.prompts.length + ledger.aiTextIntoWork.length;
  if (after < before) persistSession();
}

/* ------------------------------------------------ observation */

async function readFrontmostApp(): Promise<string> {
  try {
    const { stdout: asn } = await execAsync("lsappinfo front");
    const { stdout } = await execAsync(`lsappinfo info -only name ${asn.trim()}`);
    return /"name"="([^"]+)"/.exec(stdout)?.[1] ?? "";
  } catch {
    return "";
  }
}

function startPollers() {
  // Seed the clipboard baseline so pre-existing contents aren't counted.
  lastClipboard = clipboard.readText();

  setInterval(async () => {
    frontApp = await readFrontmostApp();
    // Every running tick is observed time, idle or not.
    ledger = addObserved(ledger, APP_POLL_MS / 1000);
    if (powerMonitor.getSystemIdleTime() < IDLE_CUTOFF_S) {
      const browserWithExtension =
        isBrowser(frontApp) && Date.now() - lastExtensionBeat < 6000;
      // When the extension is reporting, it supplies browser time per-site;
      // counting it here too would double-book the same seconds.
      if (!browserWithExtension) {
        ledger = addTime(ledger, categorize(frontApp), APP_POLL_MS / 1000);
      }
    }
    persistSession();
    updateTray();
    pushState();
  }, APP_POLL_MS);

  setInterval(() => {
    const text = clipboard.readText();
    if (text === lastClipboard) return;
    lastClipboard = text;
    if (suppressNextClipboard) {
      suppressNextClipboard = false;
      return;
    }
    if (text.trim().length === 0) return;
    const source = categorize(frontApp);
    ledger = addCopy(ledger, {
      source,
      app: frontApp || "Unknown",
      chars: text.length,
      at: new Date().toISOString(),
    });
    if (source === "ai") lastAiCopy = { chars: text.length, at: Date.now() };
    if (source === "creation") maybeNudgeStamp(frontApp, text.length);
    persistSession();
    pushState();
  }, CLIP_POLL_MS);
}

/* ------------------------------------------------ state → UI */

function currentState() {
  const summary = summarize(ledger);
  const phases = inferPhases(summary);
  const score = computeSealedScore(phases, toEvidence(ledger, summary, activeSensors()));
  return {
    ledger,
    summary,
    phases,
    score,
    frontApp,
    verifyBase: VERIFY_BASE,
    extensionConnected: Date.now() - lastExtensionBeat < 6000,
    extensionDeep: extensionDeepSeen,
  };
}

function updateTray() {
  const { score } = currentState();
  tray?.setTitle(`◐ ${score.human}%`);
}

function pushState() {
  if (panel && !panel.isDestroyed()) {
    panel.webContents.send("state", currentState());
  }
}

/* ------------------------------------------------ signing identity */

async function getKeys(): Promise<SigningKeypair> {
  const dir = app.getPath("userData");
  const file = join(dir, "keypair.json");
  try {
    const stored = JSON.parse(readFileSync(file, "utf8"));
    return await importKeypair(stored.alg, stored.privateKey, stored.publicKey);
  } catch {
    const keys = await createSigningKeypair();
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      file,
      JSON.stringify({
        alg: keys.alg,
        privateKey: await exportPrivateKey(keys.privateKey),
        publicKey: keys.publicKey,
      }),
    );
    return keys;
  }
}

/* ------------------------------------------------ windows */

function createPanel() {
  panel = new BrowserWindow({
    width: 400,
    height: 640,
    show: false,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  panel.loadFile(join(__dirname, "index.html"));
  panel.on("blur", () => panel?.hide());
}

function togglePanel() {
  if (!panel) return;
  if (panel.isVisible()) {
    panel.hide();
    return;
  }
  const bounds = tray?.getBounds();
  if (bounds && bounds.width > 0) {
    panel.setPosition(Math.round(bounds.x - 200 + bounds.width / 2), bounds.y + bounds.height + 6);
  }
  panel.show();
  pushState();
}

/* ------------------------------------------------ ipc */

/* ------------------------------------------------ extension ingest
 * The browser extension POSTs site-level observations here. Loopback only —
 * nothing is exposed beyond this machine. */

type ExtensionEvent =
  | { type: "heartbeat"; category: AppCategory; seconds: number }
  | { type: "copy"; category: AppCategory; site: string; chars: number }
  | { type: "prompt"; intent: "ask" | "generate" | "refine"; chars: number }
  | { type: "paste-in-ai"; chars: number }
  | { type: "paste-in"; site: string; chars: number };

function startIngestServer() {
  const server = createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }
    // The Studio polls this to merge ambient context into its certificates —
    // the orchestration link between the web surface and the desktop shadow.
    if (req.method === "GET" && req.url === "/state") {
      const summary = summarize(ledger);
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          ok: true,
          summary,
          startedAt: ledger.startedAt,
          extensionConnected: Date.now() - lastExtensionBeat < 6000,
          extensionDeep: extensionDeepSeen,
        }),
      );
      return;
    }
    if (req.method !== "POST" || req.url !== "/event") {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        const event = JSON.parse(body) as ExtensionEvent;
        lastExtensionBeat = Date.now();
        if (event.type === "heartbeat" && isBrowser(frontApp)) {
          if (powerMonitor.getSystemIdleTime() < IDLE_CUTOFF_S) {
            ledger = addTime(ledger, event.category, Math.min(event.seconds, 5));
          }
        } else if (event.type === "copy" && event.chars > 0) {
          ledger = addCopy(ledger, {
            source: event.category,
            app: event.site,
            chars: event.chars,
            at: new Date().toISOString(),
          });
          if (event.category === "ai") lastAiCopy = { chars: event.chars, at: Date.now() };
          persistSession();
        } else if (event.type === "prompt") {
          extensionDeepSeen = true;
          ledger = addPrompt(ledger, {
            intent: event.intent,
            chars: event.chars,
            at: new Date().toISOString(),
          });
          persistSession();
        } else if (event.type === "paste-in-ai" && event.chars > 0) {
          extensionDeepSeen = true;
          ledger = { ...ledger, pastedIntoAiChars: ledger.pastedIntoAiChars + event.chars };
          persistSession();
        } else if (event.type === "paste-in" && event.chars > 0) {
          extensionDeepSeen = true;
          if (correlatesWithAiCopy(event.chars)) {
            ledger = {
              ...ledger,
              aiTextIntoWork: [
                ...ledger.aiTextIntoWork,
                { chars: event.chars, at: new Date().toISOString() },
              ],
            };
          }
          persistSession();
        }
        pushState();
        res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
      } catch {
        res.writeHead(400).end();
      }
    });
  });
  server.listen(INGEST_PORT, "127.0.0.1");
  server.on("error", () => {
    // Port taken (second instance?) — companion still works without ingest.
  });
}

ipcMain.handle("get-state", () => currentState());

ipcMain.handle("reset", () => {
  ledger = emptyLedger(new Date().toISOString());
  try {
    rmSync(sessionFile());
  } catch {
    // Already absent.
  }
  persistSession();
  updateTray();
  return currentState();
});

async function sealClipboardContent(args: {
  title: string;
  kind: string;
  phases: PhaseDeclarations;
}) {
  const content = clipboard.readText();
  if (!content.trim()) {
    return {
      ok: false as const,
      error: "Clipboard is empty — copy the work you're about to send, then stamp it.",
    };
  }
  const summary = summarize(ledger);
  const manifest: Manifest = {
    version: 1,
    work: {
      title: args.title.trim() || "Untitled work",
      kind: args.kind,
      contentHash: await hashContent(content),
      contentChars: content.length,
      createdAt: new Date().toISOString(),
    },
    phases: args.phases,
    evidence: toEvidence(ledger, summary, activeSensors()),
  };
  const keys = await getKeys();
  const token = await issueCertificate(manifest, keys);
  const score = computeSealedScore(args.phases, manifest.evidence);
  recordStamp({
    title: manifest.work.title,
    human: score.human,
    grade: score.grade,
    kind: args.kind,
  });
  return {
    ok: true as const,
    token,
    human: score.human,
    tier: score.tier,
    grade: score.grade,
    declaredHuman: score.declaredHuman,
    verifyUrl: `${VERIFY_BASE}/verify?c=${encodeURIComponent(token)}`,
  };
}

ipcMain.handle(
  "seal-clipboard",
  async (_evt, args: { title: string; kind: string; phases: PhaseDeclarations }) =>
    sealClipboardContent(args),
);

ipcMain.handle("get-stamps", () => readStamps());

/**
 * The universal seamless seal: ⌘⇧S from inside ANY app — Google Docs, Word,
 * PowerPoint, Mail, Telegram. Copy the work, hit the hotkey, paste the stamp.
 * Declarations come from inference; open the panel instead to adjust them.
 */
async function quickSeal() {
  const phases = inferPhases(summarize(ledger));
  const res = await sealClipboardContent({ title: "Quick seal", kind: "other", phases });
  if (!res.ok) {
    new Notification({ title: "Nothing to stamp", body: res.error, silent: true }).show();
    return;
  }
  suppressNextClipboard = true;
  const stamp = `◐ ${res.human}% human · Grade ${res.grade} · Provenance\nVerify: ${res.verifyUrl}`;
  clipboard.writeText(stamp);
  lastClipboard = stamp;
  const note = new Notification({
    title: `Sealed · ${res.human}% human · Grade ${res.grade}`,
    body: "Stamp copied — paste it beneath your work. Click to review in the panel.",
    silent: true,
  });
  note.on("click", () => {
    if (panel && !panel.isVisible()) togglePanel();
  });
  note.show();
  pushState();
}

ipcMain.handle("purge", () => {
  // The user's right to be forgotten: all tracked behavior, gone now.
  ledger = emptyLedger(new Date().toISOString());
  lastAiCopy = null;
  extensionDeepSeen = false;
  for (const f of [sessionFile(), stampsFile()]) {
    try {
      rmSync(f);
    } catch {
      // Already absent.
    }
  }
  updateTray();
  return currentState();
});

ipcMain.handle("copy-text", (_evt, text: string) => {
  suppressNextClipboard = true;
  clipboard.writeText(text);
  lastClipboard = text;
});

ipcMain.handle("open-verify", (_evt, url: string) => shell.openExternal(url));

/* ------------------------------------------------ lifecycle */

app.whenReady().then(() => {
  if (process.platform === "darwin") app.dock?.hide();
  restoreSession();
  runRetention();
  setInterval(runRetention, 6 * 3600 * 1000);
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("◐ —");
  tray.setToolTip("Provenance Companion — click to stamp");
  tray.on("click", togglePanel);
  createPanel();
  startPollers();
  startIngestServer();
  globalShortcut.register("CommandOrControl+Shift+S", () => void quickSeal());
});

app.on("will-quit", () => globalShortcut.unregisterAll());

app.on("window-all-closed", () => {
  // Menu-bar app: stay alive without windows.
});
