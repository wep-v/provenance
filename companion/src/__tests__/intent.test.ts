import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { classifyPrompt } = require("../../../extension/intent.js");

describe("prompt intent classification", () => {
  it("classifies research questions as ask", () => {
    expect(classifyPrompt("What were the main causes of the 2008 financial crisis?")).toBe("ask");
    expect(classifyPrompt("how does ed25519 differ from ecdsa")).toBe("ask");
    expect(classifyPrompt("Explain the difference between TCP and UDP")).toBe("ask");
    expect(classifyPrompt("is this statistic from 2024 still accurate?")).toBe("ask");
  });

  it("classifies delegation as generate", () => {
    expect(classifyPrompt("Write me an email to my team about the quarterly results")).toBe("generate");
    expect(classifyPrompt("draft a blog post on AI provenance")).toBe("generate");
    expect(classifyPrompt("please compose a thoughtful reply to this thread")).toBe("generate");
    expect(classifyPrompt("turn this into a LinkedIn post")).toBe("generate");
  });

  it("classifies improvement of own text as refine", () => {
    expect(classifyPrompt("rewrite this paragraph to be more concise")).toBe("refine");
    expect(classifyPrompt("fix the grammar in my draft")).toBe("refine");
    expect(classifyPrompt("make this sound better")).toBe("refine");
    expect(classifyPrompt("polish the wording of the above")).toBe("refine");
  });

  it("defaults ambiguous prompts to ask (human-favorable)", () => {
    expect(classifyPrompt("thoughts on the attached spreadsheet")).toBe("ask");
  });

  it("ignores trivial fragments", () => {
    expect(classifyPrompt("ok")).toBe(null);
    expect(classifyPrompt("   ")).toBe(null);
  });
});
