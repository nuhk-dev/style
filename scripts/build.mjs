// npm run build: writes dist/ from tokens.json, templates/ and art/. dist/ is committed.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTokens } from "../lib/tokens.mjs";
import { buildFiles } from "../lib/generate.mjs";
import { loadArt } from "../lib/spook.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

export function build(outDir = join(root, "dist")) {
  const tokens = loadTokens(join(root, "tokens.json"));
  const emailTemplate = JSON.parse(readFileSync(join(root, "templates", "email.json"), "utf8"));
  const files = buildFiles(tokens, emailTemplate, loadArt(join(root, "art", "spook.json")));
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(outDir, name)), { recursive: true });
    writeFileSync(join(outDir, name), text);
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? join(root, "dist");
  const files = build(outDir);
  console.log(`wrote ${Object.keys(files).length} files to ${outDir}`);
}
