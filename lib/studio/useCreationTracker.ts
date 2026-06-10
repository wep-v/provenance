"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeCadence, type Evidence, type PhaseId, type TypingSummary } from "@/lib/provenance";

const IDLE_CUTOFF_MS = 5000;
const MAX_GAP_SAMPLES = 5000;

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
  // Cadence: raw inter-key gaps stay in this ref and never leave the page —
  // only the analyzeCadence summary is sealed.
  const keyGaps = useRef<number[]>([]);
  const backspaces = useRef(0);
  const lastTypedAt = useRef(0);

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
      const now = Date.now();
      if (chars === 1 && lastTypedAt.current > 0) {
        const gap = now - lastTypedAt.current;
        if (keyGaps.current.length < MAX_GAP_SAMPLES) keyGaps.current.push(gap);
      }
      lastTypedAt.current = now;
      if (chars > 0) setEvidence((e) => ({ ...e, typedChars: e.typedChars + chars }));
    },
    [touch],
  );

  const recordBackspace = useCallback(() => {
    touch();
    backspaces.current += 1;
    lastTypedAt.current = 0; // a deletion breaks the typing run
  }, [touch]);

  const getTyping = useCallback(
    (): TypingSummary => analyzeCadence(keyGaps.current, backspaces.current),
    [],
  );

  /** Fresh observation state for the next part of a multi-part work. */
  const resetTracking = useCallback(() => {
    keyGaps.current = [];
    backspaces.current = 0;
    lastTypedAt.current = 0;
    setEvidence({
      typedChars: 0,
      pastedChars: 0,
      pasteEvents: 0,
      activeSeconds: 0,
      aiAssists: [],
    });
  }, []);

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

  return {
    evidence,
    recordTyped,
    recordPaste,
    recordAssist,
    recordBackspace,
    getTyping,
    resetTracking,
    touch,
  };
}
