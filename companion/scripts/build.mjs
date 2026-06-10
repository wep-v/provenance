import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
mkdirSync(join(root, "dist"), { recursive: true });

await build({
  entryPoints: [join(root, "src/main.ts")],
  outfile: join(root, "dist/main.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["electron"],
});

await build({
  entryPoints: [join(root, "src/preload.ts")],
  outfile: join(root, "dist/preload.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["electron"],
});

await build({
  entryPoints: [join(root, "src/renderer/renderer.ts")],
  outfile: join(root, "dist/renderer.js"),
  bundle: true,
  platform: "browser",
  format: "iife",
});

cpSync(join(root, "src/renderer/index.html"), join(root, "dist/index.html"));
console.log("companion built → dist/");
