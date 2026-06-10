/**
 * Classifies macOS application names into authorship categories.
 * `ai`: time here (and text copied out of here) is machine authorship.
 * `creation`: tools where the human does the making.
 * `other`: everything else — neutral time.
 */

export type AppCategory = "ai" | "creation" | "other";

const AI_APPS = [
  "chatgpt",
  "claude",
  "gemini",
  "copilot",
  "perplexity",
  "cursor",
  "windsurf",
  "midjourney",
  "ollama",
  "lm studio",
];

const CREATION_APPS = [
  "pages",
  "keynote",
  "numbers",
  "microsoft word",
  "microsoft powerpoint",
  "microsoft excel",
  "textedit",
  "notes",
  "mail",
  "obsidian",
  "notion",
  "bear",
  "ulysses",
  "scrivener",
  "final cut",
  "logic pro",
  "garageband",
  "figma",
  "sketch",
  "photoshop",
  "illustrator",
  "premiere",
  "davinci resolve",
  "xcode",
  "bbedit",
  "nova",
  "sublime text",
];

const BROWSERS = [
  "safari",
  "google chrome",
  "chrome",
  "arc",
  "brave",
  "microsoft edge",
  "firefox",
  "dia",
  "orion",
];

/**
 * Browsers are opaque from the outside — what matters is the site, not the
 * app. When the Provenance extension is reporting, its per-site category wins;
 * without it, browser time falls back to `other`.
 */
export function isBrowser(appName: string): boolean {
  const name = appName.trim().toLowerCase();
  return BROWSERS.some((b) => name === b || name.includes(b));
}

export function categorize(appName: string): AppCategory {
  const name = appName.trim().toLowerCase();
  if (!name) return "other";
  if (AI_APPS.some((a) => name.includes(a))) return "ai";
  if (CREATION_APPS.some((a) => name.includes(a))) return "creation";
  return "other";
}
