/**
 * Runs only on classified sites (see manifest matches). While this tab is
 * visible and focused it heartbeats its category; copies are reported with
 * their size. Everything goes to the background worker, which relays it to
 * the local companion — nothing leaves the machine.
 */
(function () {
  const runtime = (typeof chrome !== "undefined" ? chrome : browser).runtime;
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
})();
