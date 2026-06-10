import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  nativeImage,
  powerMonitor,
  shell,
  Tray,
} from "electron";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import {
  computeScore,
  createSigningKeypair,
  exportPrivateKey,
  hashContent,
  importKeypair,
  issueCertificate,
  type Manifest,
  type PhaseDeclarations,
  type SigningKeypair,
} from "../../lib/provenance";
import { categorize } from "./registry";
import { addCopy, addTime, emptyLedger, summarize, type SessionLedger } from "./ledger";
import { inferPhases, toEvidence } from "./inference";

const execAsync = promisify(exec);

const APP_POLL_MS = 2000;
const CLIP_POLL_MS = 1500;
const IDLE_CUTOFF_S = 10;
const VERIFY_BASE = process.env.PROVENANCE_VERIFY_URL ?? "http://localhost:4100";

let tray: Tray | null = null;
let panel: BrowserWindow | null = null;
let ledger: SessionLedger = emptyLedger(new Date().toISOString());
let frontApp = "";
let lastClipboard = "";
let suppressNextClipboard = false;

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
    if (powerMonitor.getSystemIdleTime() < IDLE_CUTOFF_S) {
      ledger = addTime(ledger, categorize(frontApp), APP_POLL_MS / 1000);
    }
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
    ledger = addCopy(ledger, {
      source: categorize(frontApp),
      app: frontApp || "Unknown",
      chars: text.length,
      at: new Date().toISOString(),
    });
    pushState();
  }, CLIP_POLL_MS);
}

/* ------------------------------------------------ state → UI */

function currentState() {
  const summary = summarize(ledger);
  const phases = inferPhases(summary);
  const score = computeScore(phases);
  return { ledger, summary, phases, score, frontApp, verifyBase: VERIFY_BASE };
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

ipcMain.handle("get-state", () => currentState());

ipcMain.handle("reset", () => {
  ledger = emptyLedger(new Date().toISOString());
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
        createdAt: new Date().toISOString(),
      },
      phases: args.phases,
      evidence: toEvidence(ledger, summary),
    };
    const keys = await getKeys();
    const token = await issueCertificate(manifest, keys);
    const score = computeScore(args.phases);
    return {
      ok: true as const,
      token,
      human: score.human,
      tier: score.tier,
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
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("◐ 100%");
  tray.setToolTip("Provenance Companion — click to stamp");
  tray.on("click", togglePanel);
  createPanel();
  startPollers();
});

app.on("window-all-closed", () => {
  // Menu-bar app: stay alive without windows.
});
