const runtime = typeof browser !== "undefined" ? browser : chrome;

runtime.storage.local.get(["companionUp", "lastRelay", "deepMode"]).then(({ companionUp, lastRelay, deepMode }) => {
  const el = document.getElementById("status");
  const fresh = lastRelay && Date.now() - lastRelay < 30000;
  if (companionUp && fresh) {
    el.textContent = "✓ relaying to companion";
    el.className = "ok";
  } else if (companionUp === false) {
    el.textContent = "✗ companion not running";
    el.className = "down";
  } else {
    el.textContent = "idle — no classified site active";
  }
  document.getElementById("deep").checked = Boolean(deepMode);
});

document.getElementById("deep").addEventListener("change", (e) => {
  runtime.storage.local.set({ deepMode: e.target.checked });
});
