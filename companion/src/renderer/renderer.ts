/// <reference lib="dom" />
import type { PhaseDeclarations, PhaseId, Score } from "../../../lib/provenance";

interface StampEntry {
  at: string;
  sessionStartedAt: string;
  title?: string;
  human?: number;
  grade?: string;
  kind?: string;
}

interface State {
  ledger: { startedAt: string; gaps?: { at: string; seconds: number }[] };
  summary: {
    activeSeconds: number;
    aiSeconds: number;
    creationSeconds: number;
    aiCopiedChars: number;
    humanCopiedChars: number;
    aiCopyEvents: number;
    observedSeconds: number;
    unobservedSeconds: number;
  };
  phases: PhaseDeclarations;
  score: Score;
  frontApp: string;
  extensionConnected: boolean;
  extensionDeep: boolean;
}

declare global {
  interface Window {
    companion: {
      getState(): Promise<State>;
      reset(): Promise<State>;
      purge(): Promise<State>;
      getStamps(): Promise<StampEntry[]>;
      sealClipboard(args: {
        title: string;
        kind: string;
        phases: PhaseDeclarations;
      }): Promise<
        | {
            ok: true;
            token: string;
            human: number;
            tier: string;
            grade: string;
            declaredHuman: number;
            verifyUrl: string;
          }
        | { ok: false; error: string }
      >;
      copyText(text: string): Promise<void>;
      openVerify(url: string): Promise<void>;
      onState(fn: (state: State) => void): void;
    };
  }
}

const PHASE_LABELS: Record<PhaseId, string> = {
  conception: "Conception",
  research: "Research",
  drafting: "Drafting",
  refinement: "Refinement",
  production: "Production",
};
const LEVEL_LABELS = ["None", "Consulted", "Collaborated", "Delegated", "Autonomous"];
const PHASE_IDS = Object.keys(PHASE_LABELS) as PhaseId[];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Phases the user has explicitly set — inference no longer overwrites these. */
const touched = new Map<PhaseId, number>();
let latest: State | null = null;

function effectivePhases(state: State): PhaseDeclarations {
  const merged = structuredClone(state.phases);
  for (const [id, level] of touched) {
    merged[id].level = level as PhaseDeclarations[PhaseId]["level"];
  }
  return merged;
}

function scoreFor(
  phases: PhaseDeclarations,
  summary: State["summary"],
): { human: number; declared: number; ratio: number; grade: string } {
  // Mirror of lib scoring for display; sealing recomputes authoritatively.
  const weights: Record<PhaseId, number> = {
    conception: 20, research: 10, drafting: 40, refinement: 20, production: 10,
  };
  let ai = 0;
  for (const id of PHASE_IDS) ai += weights[id] * (phases[id].level / 4);
  const declared = 100 - Math.round(ai);
  const total = summary.observedSeconds + summary.unobservedSeconds;
  const ratio = total <= 0 ? 0 : summary.observedSeconds / total;
  const human = Math.round(ratio * declared + (1 - ratio) * 50);
  let grade = ratio >= 0.9 ? "A" : ratio >= 0.3 ? "B" : "C";
  // Transparency cap: Grade A needs deep observation (extension deep mode).
  if (grade === "A" && !latest?.extensionDeep) grade = "B";
  return { human, declared, ratio, grade };
}

function tierFor(human: number): string {
  if (human >= 95) return "Handmade";
  if (human >= 75) return "Human-led";
  if (human >= 40) return "Collaborative";
  if (human >= 10) return "AI-led";
  return "AI-made";
}

function fmtMin(s: number): string {
  return s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m`;
}

function render(state: State) {
  latest = state;
  const phases = effectivePhases(state);
  const { human, declared, ratio, grade } = scoreFor(phases, state.summary);

  $("score").innerHTML = `${human}<sup>%</sup>`;
  $("tier").textContent = tierFor(human);
  $("barh").style.width = `${human}%`;
  $("lh").textContent = `HUMAN ${human}`;
  $("lm").textContent = `AI ${100 - human} · GRADE ${grade}`;
  $("front").textContent = state.frontApp ? `now: ${state.frontApp}` : "";

  $("s-unobs").textContent = fmtMin(state.summary.unobservedSeconds);
  $("s-grade").textContent = grade;
  $("s-ext").textContent = state.extensionConnected ? "✓ live" : "not seen";
  const tierHint = $("tier-hint");
  if (ratio >= 0.9 && !state.extensionDeep) {
    tierHint.style.display = "block";
    tierHint.textContent =
      "Grade A requires full transparency — enable Deep observation in the browser extension popup.";
  } else {
    tierHint.style.display = "none";
  }

  const warn = $("gap-warn");
  if (state.summary.unobservedSeconds >= 1) {
    warn.style.display = "block";
    warn.textContent = `${fmtMin(state.summary.unobservedSeconds)} unobserved (companion was closed) — scored 50/50 human/AI. Declared ${declared}% → effective ${human}% at ${Math.round(ratio * 100)}% coverage.`;
  } else {
    warn.style.display = "none";
  }

  $("s-create").textContent = fmtMin(state.summary.creationSeconds);
  $("s-ai").textContent = fmtMin(state.summary.aiSeconds);
  $("s-other").textContent = fmtMin(
    state.summary.activeSeconds - state.summary.creationSeconds - state.summary.aiSeconds,
  );
  $("s-aichars").textContent = `${state.summary.aiCopiedChars.toLocaleString()} ch`;
  $("s-hchars").textContent = `${state.summary.humanCopiedChars.toLocaleString()} ch`;
  $("s-events").textContent = String(state.summary.aiCopyEvents);

  const host = $("phases");
  host.innerHTML = "";
  for (const id of PHASE_IDS) {
    const row = document.createElement("div");
    row.className = "phase";
    const name = document.createElement("div");
    name.className = "name";
    name.innerHTML = `${PHASE_LABELS[id]}<span class="lvl">${LEVEL_LABELS[phases[id].level]}${
      touched.has(id) ? " · set by you" : " · inferred"
    }</span>`;
    const seg = document.createElement("div");
    seg.className = "seg";
    for (let level = 0; level <= 4; level++) {
      const b = document.createElement("button");
      b.textContent = String(level);
      if (phases[id].level === level) b.className = level === 0 ? "on0" : "on";
      b.addEventListener("click", () => {
        touched.set(id, level);
        if (latest) render(latest);
      });
      seg.appendChild(b);
    }
    row.append(name, seg);
    host.appendChild(row);
  }
}

async function stamp() {
  if (!latest) return;
  const btn = $<HTMLButtonElement>("stamp");
  btn.disabled = true;
  btn.textContent = "Sealing…";
  try {
    const res = await window.companion.sealClipboard({
      title: $<HTMLInputElement>("title").value,
      kind: $<HTMLSelectElement>("kind").value,
      phases: effectivePhases(latest),
    });
    const out = $("result");
    out.style.display = "block";
    if (!res.ok) {
      out.className = "err";
      out.innerHTML = `<span class="doc-label" style="color:var(--human)">Nothing to stamp</span><p style="margin-top:4px;font-size:11px">${res.error}</p>`;
      return;
    }
    out.className = "";
    out.innerHTML = `
      <span class="doc-label">Sealed · ${res.human}% human · ${res.tier.replace("-", " ")} · grade ${res.grade}</span>
      <div class="token">${res.token}</div>
      <div class="actions">
        <button id="copy-stamp">Copy stamp</button>
        <button id="copy-token">Copy token</button>
        <button id="open-verify">Open verifier</button>
      </div>`;
    $("copy-stamp").addEventListener("click", () =>
      window.companion.copyText(
        `◐ ${res.human}% human · ${tierFor(res.human)} · Grade ${res.grade} · Provenance\nVerify: ${res.verifyUrl}`,
      ),
    );
    $("copy-token").addEventListener("click", () => window.companion.copyText(res.token));
    $("open-verify").addEventListener("click", () => window.companion.openVerify(res.verifyUrl));
  } finally {
    btn.disabled = false;
    btn.textContent = "Stamp what’s on my clipboard";
  }
}

/* ---- Activity dashboard ---- */

function fmtClock(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

async function renderActivity() {
  if (!latest) return;
  const s = latest.summary;
  $("act-overview").textContent = `Started ${fmtClock(latest.ledger.startedAt)} · ${fmtMin(
    s.observedSeconds,
  )} observed · ${fmtMin(s.unobservedSeconds)} unobserved`;
  $("a-create").textContent = fmtMin(s.creationSeconds);
  $("a-ai").textContent = fmtMin(s.aiSeconds);
  $("a-other").textContent = fmtMin(s.activeSeconds - s.creationSeconds - s.aiSeconds);

  const gaps = latest.ledger.gaps ?? [];
  $("act-gaps").innerHTML = gaps.length
    ? gaps
        .slice(-8)
        .reverse()
        .map((g) => `<div class="black">${fmtClock(g.at)} — tracker off for ${fmtMin(g.seconds)}</div>`)
        .join("")
    : '<p class="hint" style="text-align:left">None — continuously observed.</p>';

  $("act-inter").textContent =
    s.askPrompts + s.generatePrompts + s.refinePrompts > 0 || s.aiTextIntoWork > 0
      ? `${s.askPrompts} asking · ${s.generatePrompts} generating · ${s.refinePrompts} refining · ${s.aiTextIntoWork} AI cop${s.aiTextIntoWork === 1 ? "y" : "ies"} matched into work · ${s.aiCopiedChars.toLocaleString()} ch AI text in`
      : "No AI interaction observed this session.";

  const stamps = await window.companion.getStamps();
  $("act-seals").innerHTML = stamps.length
    ? stamps
        .slice(-12)
        .reverse()
        .map(
          (st) =>
            `<div class="sealrow"><span>${st.title ?? "Sealed work"}</span><span class="m">${
              st.human != null ? `${st.human}% · ${st.grade}` : ""
            } · ${fmtClock(st.at)}</span></div>`,
        )
        .join("")
    : '<p class="hint" style="text-align:left">No seals yet — stamp something.</p>';
}

function showTab(which: "stamp" | "activity") {
  $("view-stamp").style.display = which === "stamp" ? "block" : "none";
  $("view-activity").style.display = which === "activity" ? "block" : "none";
  $("tab-stamp").classList.toggle("on", which === "stamp");
  $("tab-activity").classList.toggle("on", which === "activity");
  if (which === "activity") void renderActivity();
}

$("tab-stamp").addEventListener("click", () => showTab("stamp"));
$("tab-activity").addEventListener("click", () => showTab("activity"));

$("stamp").addEventListener("click", stamp);
$("reset").addEventListener("click", async () => {
  touched.clear();
  render(await window.companion.reset());
});
$("purge").addEventListener("click", async () => {
  touched.clear();
  render(await window.companion.purge());
});

window.companion.onState(render);
void window.companion.getState().then(render);
