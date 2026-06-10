/**
 * Runs only on classified sites (see manifest matches). Base mode (install
 * consent): visible-tab heartbeats and copy sizes. Deep observation mode
 * (explicit opt-in via the popup): prompt intent classified locally on AI
 * sites (text never leaves the page — only category and size), paste-ins to
 * AI sites (your own text going in), and paste-ins to creation sites (for
 * AI-text-into-work correlation). Everything relays to the local companion.
 */
(function () {
  const runtime = (typeof browser !== "undefined" ? browser : chrome).runtime;
  const storage = (typeof browser !== "undefined" ? browser : chrome).storage;
  const category = self.ProvenanceClassifier.classifySite(location.hostname);
  if (!category) return;

  function send(message) {
    try {
      runtime.sendMessage(message);
    } catch {
      // Extension context invalidated (update/reload) — stop quietly.
    }
  }

  setInterval(() => {
    if (document.visibilityState === "visible" && document.hasFocus()) {
      send({ type: "heartbeat", category, seconds: 2 });
    }
  }, 2000);

  document.addEventListener("copy", () => {
    const chars = String(self.getSelection() || "").length;
    if (chars > 0) {
      send({ type: "copy", category, site: location.hostname, chars });
    }
  });

  // ---- Deep observation (opt-in) ----
  let deep = false;
  storage.local.get("deepMode").then(({ deepMode }) => {
    deep = Boolean(deepMode);
  });
  storage.onChanged.addListener((changes) => {
    if (changes.deepMode) deep = Boolean(changes.deepMode.newValue);
  });

  if (category === "ai") {
    // Prompt capture: buffer what the user types on the page; on Enter,
    // classify locally and discard the text.
    let buffer = "";
    let lastKey = 0;
    document.addEventListener(
      "keydown",
      (e) => {
        if (!deep) return;
        const now = Date.now();
        if (now - lastKey > 30000) buffer = "";
        lastKey = now;
        if (e.key === "Enter" && !e.shiftKey) {
          const intent = self.ProvenanceIntent.classifyPrompt(buffer);
          if (intent) send({ type: "prompt", intent, chars: buffer.length });
          buffer = "";
        } else if (e.key === "Backspace") {
          buffer = buffer.slice(0, -1);
        } else if (e.key.length === 1) {
          buffer += e.key;
        }
      },
      true,
    );

    // The creator's own text going INTO the AI — refinement-shaped use.
    document.addEventListener("paste", (e) => {
      if (!deep) return;
      const chars = (e.clipboardData?.getData("text") ?? "").length;
      if (chars > 0) send({ type: "paste-in-ai", chars });
    });
  }

  if (category === "creation") {
    // Pastes into creation tools — correlated against recent AI copy-outs
    // by the companion to confirm AI text entering the work.
    document.addEventListener("paste", (e) => {
      if (!deep) return;
      const chars = (e.clipboardData?.getData("text") ?? "").length;
      if (chars > 0) send({ type: "paste-in", site: location.hostname, chars });
    });
  }
})();
