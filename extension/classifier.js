/**
 * Site → authorship category. Shared by the content script (via manifest
 * ordering) and the test suite (via require). Keep in sync with
 * manifest.json content_scripts matches.
 */
(function (root) {
  const AI_SITES = [
    "chatgpt.com",
    "chat.openai.com",
    "claude.ai",
    "gemini.google.com",
    "aistudio.google.com",
    "perplexity.ai",
    "copilot.microsoft.com",
    "poe.com",
    "chat.deepseek.com",
    "grok.com",
    "chat.mistral.ai",
    "meta.ai",
  ];

  const CREATION_SITES = [
    "docs.google.com",
    "mail.google.com",
    "outlook.live.com",
    "outlook.office.com",
    "notion.so",
    "overleaf.com",
    "canva.com",
    "figma.com",
    "substack.com",
    "medium.com",
  ];

  function matchesSite(host, site) {
    return host === site || host.endsWith("." + site);
  }

  /** Returns "ai" | "creation" | null (null = not a classified site). */
  function classifySite(hostname) {
    const host = String(hostname || "").toLowerCase();
    if (AI_SITES.some((s) => matchesSite(host, s))) return "ai";
    if (CREATION_SITES.some((s) => matchesSite(host, s))) return "creation";
    return null;
  }

  const api = { AI_SITES, CREATION_SITES, classifySite };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ProvenanceClassifier = api;
})(typeof self !== "undefined" ? self : globalThis);
