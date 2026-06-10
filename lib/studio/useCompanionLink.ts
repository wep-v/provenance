"use client";

import { useEffect, useRef, useState } from "react";

const COMPANION_STATE_URL = "http://127.0.0.1:48217/state";
const POLL_MS = 5000;

interface CompanionSummary {
  aiSeconds: number;
  creationSeconds: number;
  activeSeconds: number;
  aiCopiedChars: number;
}

export interface AmbientDelta {
  aiSeconds: number;
  creationSeconds: number;
  otherSeconds: number;
  aiCopiedChars: number;
}

/**
 * Orchestration link: if the Provenance Companion is running on this machine,
 * the Studio merges what it observed *during this session* (delta from the
 * first successful poll) into its evidence. With the companion vouching for
 * time spent away from the tab, that time is observed rather than blind.
 */
export function useCompanionLink() {
  const [linked, setLinked] = useState(false);
  const [extensionDeep, setExtensionDeep] = useState(false);
  const [ambient, setAmbient] = useState<AmbientDelta>({
    aiSeconds: 0,
    creationSeconds: 0,
    otherSeconds: 0,
    aiCopiedChars: 0,
  });
  const baseline = useRef<CompanionSummary | null>(null);
  const linkedRef = useRef(false);

  useEffect(() => {
    let stopped = false;
    async function poll() {
      try {
        const res = await fetch(COMPANION_STATE_URL, { signal: AbortSignal.timeout(1500) });
        const data = (await res.json()) as {
          ok: boolean;
          summary: CompanionSummary;
          extensionDeep?: boolean;
        };
        if (stopped || !data.ok) return;
        setExtensionDeep(Boolean(data.extensionDeep));
        if (!baseline.current) baseline.current = data.summary;
        const b = baseline.current;
        const s = data.summary;
        setAmbient({
          aiSeconds: Math.max(0, s.aiSeconds - b.aiSeconds),
          creationSeconds: Math.max(0, s.creationSeconds - b.creationSeconds),
          otherSeconds: Math.max(
            0,
            s.activeSeconds - b.activeSeconds - (s.aiSeconds - b.aiSeconds) - (s.creationSeconds - b.creationSeconds),
          ),
          aiCopiedChars: Math.max(0, s.aiCopiedChars - b.aiCopiedChars),
        });
        linkedRef.current = true;
        setLinked(true);
      } catch {
        if (!stopped) {
          linkedRef.current = false;
          setLinked(false);
        }
      }
    }
    void poll();
    const t = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, []);

  return { linked, linkedRef, ambient, extensionDeep };
}
