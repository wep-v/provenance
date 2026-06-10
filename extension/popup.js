const runtime = typeof chrome !== "undefined" ? chrome : browser;
runtime.storage.local.get(["companionUp", "lastRelay"]).then(({ companionUp, lastRelay }) => {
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
});
