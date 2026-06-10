"use client";

import {
  AI_LEVEL_META,
  PHASES,
  PHASE_META,
  type AiLevel,
  type PhaseDeclarations,
  type PhaseId,
} from "@/lib/provenance";

const LEVELS: AiLevel[] = [0, 1, 2, 3, 4];

/** A divergence between what was observed and what is declared. */
export interface HonestyFlag {
  phase: PhaseId;
  message: string;
}

export function PhaseLedgerEditor({
  phases,
  onChange,
  flags,
}: {
  phases: PhaseDeclarations;
  onChange: (next: PhaseDeclarations) => void;
  flags: HonestyFlag[];
}) {
  function patch(id: PhaseId, p: Partial<PhaseDeclarations[PhaseId]>) {
    onChange({ ...phases, [id]: { ...phases[id], ...p } });
  }

  return (
    <div className="divide-y divide-line">
      {PHASES.map((id) => {
        const decl = phases[id];
        const flag = flags.find((f) => f.phase === id);
        return (
          <div key={id} className="py-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span
                  className={`text-sm font-semibold ${decl.applicable ? "" : "text-ink-faint line-through"}`}
                >
                  {PHASE_META[id].label}
                </span>
                <span className="ml-2 font-mono text-[10px] text-ink-faint">
                  w{PHASE_META[id].weight}
                </span>
              </div>
              <button
                type="button"
                onClick={() => patch(id, { applicable: !decl.applicable })}
                className="doc-label text-[10px] underline decoration-line-strong underline-offset-2 hover:text-human"
              >
                {decl.applicable ? "skip" : "include"}
              </button>
            </div>

            {decl.applicable && (
              <>
                <div
                  className="mt-2 grid grid-cols-5 gap-px border border-line-strong bg-line-strong"
                  role="radiogroup"
                  aria-label={`AI involvement in ${PHASE_META[id].label}`}
                >
                  {LEVELS.map((level) => {
                    const selected = decl.level === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        title={`${AI_LEVEL_META[level].label} — ${AI_LEVEL_META[level].description}`}
                        onClick={() => patch(id, { level })}
                        className={`px-1 py-1.5 font-mono text-[11px] transition-colors ${
                          selected
                            ? level === 0
                              ? "bg-human text-paper"
                              : "bg-machine text-paper"
                            : "bg-paper-raised text-ink-soft hover:bg-paper-deep"
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">
                  <span className="font-semibold">{AI_LEVEL_META[decl.level].label}.</span>{" "}
                  {AI_LEVEL_META[decl.level].description}
                </p>
              </>
            )}

            {flag && (
              <p className="mt-2 border-l-2 border-human bg-paper-deep px-2 py-1.5 text-xs text-human-deep">
                {flag.message}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
