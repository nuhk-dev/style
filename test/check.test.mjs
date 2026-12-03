import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkPaths } from "../lib/check.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const fixtures = fileURLToPath(new URL("fixtures/", import.meta.url));
const run = (...paths) => checkPaths(paths, { cwd: fixtures }).problems;

const cases = {
  "bad/hex.css": ["bad/hex.css:2: raw colour #18223a; use a token"],
  "bad/colour-fn.css": [
    "bad/colour-fn.css:2: raw colour rgb(); use a token",
    "bad/colour-fn.css:3: raw colour rgba(); use a token",
    "bad/colour-fn.css:4: raw colour hsl(); use a token",
  ],
  "bad/named.css": ["bad/named.css:2: raw colour white; use a token"],
  "bad/length.css": [
    "bad/length.css:2: raw length 16px; use var(--token)",
    "bad/length.css:3: raw length 1.2rem; use var(--token)",
    "bad/length.css:4: raw length .5em; use var(--token)",
    "bad/length.css:5: raw length 32px; use var(--token)",
    "bad/length.css:6: raw length 22px; use var(--token)",
    "bad/length.css:8: raw length 700px; use a breakpoint (600px or 1024px)",
  ],
  "bad/breakpoint.css": [
    "bad/breakpoint.css:1: raw length 600px; use var(--token)",
    "bad/breakpoint.css:2: raw length 1000px; use a breakpoint (600px or 1024px)",
    "bad/breakpoint.css:5: raw length 600px; use a token",
    "bad/breakpoint.css:8: raw length 37.5rem; use a breakpoint (600px or 1024px)",
  ],
  "bad/style-attr.html": ["bad/style-attr.html:2: inline style attribute; use a class"],
  "bad/style-element.html": ["bad/style-element.html:2: <style> element; use the generated stylesheet"],
  "bad/colour.html": ["bad/colour.html:2: raw colour #ff5468; use a token", 'bad/colour.html:3: raw colour "red"; use a token'],
  "bad/jsx-style.jsx": ["bad/jsx-style.jsx:2: inline style object; use a class or a theme style"],
  "bad/colour.js": [
    "bad/colour.js:2: raw colour #fbfcfe; use a token",
    'bad/colour.js:2: raw colour "black"; use a token',
    "bad/colour.js:3: raw colour rgba(); use a token",
  ],
  "bad/html-in-js.js": ["bad/html-in-js.js:1: inline style attribute; use a class or emailStyle()"],
};

for (const [file, expected] of Object.entries(cases)) {
  test(`the check catches ${file}`, () => {
    assert.deepEqual(run(file).sort(), expected.sort());
  });
}

test("the check passes clean files", () => {
  assert.deepEqual(run("clean"), []);
});

test("the check allows exactly the breakpoint widths inside @media", () => {
  assert.deepEqual(run("clean/media.css"), []);
});

test("the check passes generated files", () => {
  assert.deepEqual(run("generated"), []);
});

test("the CLI exits 1 and lists file:line: reason", () => {
  const result = spawnSync(process.execPath, [`${root}bin/nuhk-style-check.mjs`, "bad"], { cwd: fixtures, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /^bad\/hex\.css:2: raw colour #18223a; use a token$/m);
});

test("the CLI exits 1 on a path that does not exist", () => {
  const result = spawnSync(process.execPath, [`${root}bin/nuhk-style-check.mjs`, "nowhere"], { cwd: fixtures, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /nowhere: not found/);
});

test("the repo passes its own check", () => {
  const out = execFileSync(process.execPath, ["bin/nuhk-style-check.mjs", "templates", "art", "bin", "lib", "scripts", "dist"], { cwd: root, encoding: "utf8" });
  assert.match(out, /file\(s\) clean/);
});
