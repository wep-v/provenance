"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Evidence, PhaseId } from "@/lib/provenance";

const IDLE_CUTOFF_MS = 5000;

/**
 * Observes how the work is actually being made: characters typed vs. pasted,
 * paste events, active (non-idle) time, and AI assist invocations.
 */
export function useCreationTracker() {
  const [evidence, setEvidence] = useState<Evidence>({
    typedChars: 0,
    pastedChars: 0,
    pasteEvents: 0,
    activeSeconds: 0,
    aiAssists: [],
  });
  const lastActivity = useRef(0);

  const touch = useCallback(() => {
    lastActivity.current = Date.now();
  }, []);

  useEffect(() => {
    const tick = setInterval(() => {
      if (Date.now() - lastActivity.current < IDLE_CUTOFF_MS) {
        setEvidence((e) => ({ ...e, activeSeconds: e.activeSeconds + 1 }));
      }
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const recordTyped = useCallback(
    (chars: number) => {
      touch();
      if (chars > 0) setEvidence((e) => ({ ...e, typedChars: e.typedChars + chars }));
    },
    [touch],
  );

  const recordPaste = useCallback(
    (chars: number) => {
      touch();
      setEvidence((e) => ({
        ...e,
        pastedChars: e.pastedChars + chars,
        pasteEvents: e.pasteEvents + 1,
      }));
    },
    [touch],
  );

  const recordAssist = useCallback(
    (phase: PhaseId, kind: string) => {
      touch();
      setEvidence((e) => ({
        ...e,
        aiAssists: [...e.aiAssists, { phase, kind, at: new Date().toISOString() }],
      }));
    },
    [touch],
  );

  return { evidence, recordTyped, recordPaste, recordAssist, touch };
}
