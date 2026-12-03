#!/usr/bin/env node
// nuhk-style-check [path ...]: fails on raw colours, raw lengths and inline styles.
// Paths default to src and public. No config file, no allowlist.

import { checkPaths } from "../lib/check.mjs";

const given = process.argv.slice(2);
const paths = given.length ? given : ["src", "public"];
const { problems, files, missing } = checkPaths(paths, { requireAll: given.length > 0 });

for (const path of missing) console.error(`${path}: not found`);
for (const problem of problems) console.error(problem);

if (problems.length || missing.length) {
  console.error(`nuhk-style-check: ${problems.length} problem(s) in ${files} file(s) checked`);
  process.exit(1);
}
console.log(`nuhk-style-check: ${files} file(s) clean`);
