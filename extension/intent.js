/**
 * Local prompt-intent classification for deep observation mode.
 * Runs entirely in the content script: the prompt text is classified here
 * and discarded — only the category and character count ever leave the page.
 *
 *   ask      — research/consultation: the human is gathering, the human writes
 *   generate — delegation: the AI is being asked to produce the work
 *   refine   — the human's own text is being improved by the AI
 */
(function (root) {
  const GENERATE = [
    /^(please\s+)?(write|draft|compose|create|generate|produce|make)\b/,
    /\b(write|draft|compose|generate)\s+(me\s+|us\s+)?(a|an|the|some)\b/,
    /\bgive me (a|an|the)\s+\w+\s*(post|email|essay|article|script|outline|caption|reply|response|letter|summary of this)/,
    /\bturn (this|these|it) into\b/,
    /\bmake (this|it) (into|sound|read)\b/,
  ];
  const REFINE = [
    /\b(rewrite|rephrase|reword|revise|improve|polish|tighten|shorten|lengthen|expand|edit|proofread|fix)\b.*\b(this|my|the above|it|paragraph|sentence|draft|text|wording|grammar)\b/,
    /\b(fix|check) (the |my )?(grammar|spelling|tone|flow)\b/,
    /\bmake (this|it|my \w+) (sound |read |feel )?(better|clearer|shorter|longer|more \w+|less \w+)\b/,
  ];
  const ASK = [
    /^(what|why|how|when|where|who|which|whose|is|are|was|were|do|does|did|can|could|should|would|will|explain|tell me about|describe|compare|summarize|define)\b/,
    /\?\s*$/,
  ];

  function classifyPrompt(text) {
    const t = String(text || "").trim().toLowerCase();
    if (t.length < 8) return null;
    if (REFINE.some((r) => r.test(t))) return "refine";
    if (GENERATE.some((r) => r.test(t))) return "generate";
    if (ASK.some((r) => r.test(t))) return "ask";
    return "ask"; // unknown shapes default to the human-favorable reading
  }

  const api = { classifyPrompt };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ProvenanceIntent = api;
})(typeof self !== "undefined" ? self : globalThis);
