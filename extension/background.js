/**
 * Relay worker: forwards content-script observations to the Provenance
 * Companion's loopback ingest endpoint. If the companion isn't running,
 * events are dropped (the companion's coverage accounting already treats
 * what it didn't see as unobserved).
 */
const ENDPOINT = "http://127.0.0.1:48217/event";
const runtime = typeof browser !== "undefined" ? browser : chrome;

const RELAYED = new Set(["heartbeat", "copy", "prompt", "paste-in-ai", "paste-in"]);

runtime.runtime.onMessage.addListener((message) => {
  if (!message || !RELAYED.has(message.type)) return;
  fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(message),
  })
    .then(() => runtime.storage.local.set({ companionUp: true, lastRelay: Date.now() }))
    .catch(() => runtime.storage.local.set({ companionUp: false }));
});
