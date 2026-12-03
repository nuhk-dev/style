// npm run build: writes dist/ from tokens.json and templates/. dist/ is committed.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTokens } from "../lib/tokens.mjs";
import { buildFiles } from "../lib/generate.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

export function build(outDir = join(root, "dist")) {
  const tokens = loadTokens(join(root, "tokens.json"));
  const emailTemplate = JSON.parse(readFileSync(join(root, "templates", "email.json"), "utf8"));
  const files = buildFiles(tokens, emailTemplate);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(outDir, name), text);
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? join(root, "dist");
  const files = build(outDir);
  console.log(`wrote ${Object.keys(files).length} files to ${outDir}`);
}
