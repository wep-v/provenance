import {
  app,
  BrowserWindow,
  clipboard,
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
  addTime,
  addUnobserved,
  emptyLedger,
  summarize,
  type SessionLedger,
} from "./ledger";
import { inferPhases, toEvidence } from "./inference";

const execAsync = promisify(exec);

const APP_POLL_MS = 2000;
const CLIP_POLL_MS = 1500;
const IDLE_CUTOFF_S = 10;
/** Gaps longer than this between heartbeats count as unobserved time. */
const GAP_GRACE_S = 15;
const INGEST_PORT = 48217;
const VERIFY_BASE = process.env.PROVENANCE_VERIFY_URL ?? "http://localhost:4100";

let tray: Tray | null = null;
let panel: BrowserWindow | null = null;
let ledger: SessionLedger = emptyLedger(new Date().toISOString());
let frontApp = "";
let lastClipboard = "";
let suppressNextClipboard = false;
let lastExtensionBeat = 0;
let lastStampNudge = 0;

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
      ledger = addUnobserved(ledger, Math.round(gapSeconds));
    }
  } catch {
    // No prior session — fresh ledger.
  }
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
    if (source === "creation") maybeNudgeStamp(frontApp, text.length);
    persistSession();
    pushState();
  }, CLIP_POLL_MS);
}

/* ------------------------------------------------ state → UI */

function currentState() {
  const summary = summarize(ledger);
  const phases = inferPhases(summary);
  const score = computeSealedScore(phases, toEvidence(ledger, summary));
  return {
    ledger,
    summary,
    phases,
    score,
    frontApp,
    verifyBase: VERIFY_BASE,
    extensionConnected: Date.now() - lastExtensionBeat < 6000,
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
  | { type: "copy"; category: AppCategory; site: string; chars: number };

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
      res
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify({ ok: true, summary, startedAt: ledger.startedAt }));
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

ipcMain.handle(
  "seal-clipboard",
  async (_evt, args: { title: string; kind: string; phases: PhaseDeclarations }) => {
    const content = clipboard.readText();
    if (!content.trim()) {
      return { ok: false as const, error: "Clipboard is empty — copy the work you're about to send, then stamp it." };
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
      evidence: toEvidence(ledger, summary),
    };
    const keys = await getKeys();
    const token = await issueCertificate(manifest, keys);
    const score = computeSealedScore(args.phases, manifest.evidence);
    return {
      ok: true as const,
      token,
      human: score.human,
      tier: score.tier,
      grade: score.grade,
      declaredHuman: score.declaredHuman,
      verifyUrl: `${VERIFY_BASE}/verify?c=${encodeURIComponent(token)}`,
    };
  },
);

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
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("◐ —");
  tray.setToolTip("Provenance Companion — click to stamp");
  tray.on("click", togglePanel);
  createPanel();
  startPollers();
  startIngestServer();
});

app.on("window-all-closed", () => {
  // Menu-bar app: stay alive without windows.
});
