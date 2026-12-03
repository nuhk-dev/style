import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../scripts/build.mjs";
import { loadTokens, entries, colours, flat, resolve, themeValueOf, MARKER_CSS } from "./helpers.mjs";

const tokens = loadTokens();
const dist = new URL("../dist/", import.meta.url);

test("the build is deterministic and matches the committed dist/", () => {
  const a = mkdtempSync(join(tmpdir(), "nuhk-style-a-"));
  const b = mkdtempSync(join(tmpdir(), "nuhk-style-b-"));
  const first = build(a);
  const second = build(b);
  assert.deepEqual(first, second);
  for (const name of readdirSync(a)) {
    assert.equal(readFileSync(join(a, name), "utf8"), readFileSync(join(b, name), "utf8"), name);
    assert.equal(readFileSync(join(a, name), "utf8"), readFileSync(new URL(name, dist), "utf8"), `dist/${name} is stale; run npm run build`);
  }
});

test("every generated file starts with the marker", () => {
  for (const name of readdirSync(dist)) {
    assert.equal(readFileSync(new URL(name, dist), "utf8").split("\n", 1)[0], MARKER_CSS, name);
  }
});

test("every token appears in tokens.css", () => {
  const css = readFileSync(new URL("tokens.css", dist), "utf8");
  const root = css.slice(0, css.indexOf("@media"));
  for (const name of Object.keys(tokens.colour.light)) assert.match(root, new RegExp(`--${name}: `), name);
  for (const [, name] of entries(tokens)) assert.match(root, new RegExp(`--${name}: `), name);
  assert.match(root, /color-scheme: light;/);
});

test("every token appears in theme.js with the right value", async () => {
  const theme = await import(new URL("theme.js", dist));
  const exportOf = { font: "fonts" };
  assert.deepEqual(theme.light, colours(tokens, "light"));
  assert.deepEqual(theme.dark, colours(tokens, "dark"));
  for (const [group, name, value] of entries(tokens)) {
    if (group === "shadow") {
      for (const mode of ["light", "dark"]) {
        assert.equal(theme.shadow[mode][name], resolve(value, flat(tokens, mode)), `${mode} shadow ${name}`);
      }
      continue;
    }
    const exported = theme[exportOf[group] ?? group];
    assert.ok(exported && name in exported, `${group}.${name} missing from theme.js`);
    assert.equal(exported[name], themeValueOf(resolve(value, flat(tokens, "light"))), name);
  }
  assert.equal(theme.space.s4, 16);
  assert.equal(theme.text["t-s"], 13.712);
  assert.equal(theme.layout.gutter, 16);
  assert.equal(theme.motion["dur-walk"], 9000);
});

test("dark mode overrides only the listed values, in both dark rules", () => {
  const css = readFileSync(new URL("tokens.css", dist), "utf8");
  const blocks = [
    css.slice(css.indexOf(':root:not([data-theme="light"])'), css.indexOf(':root[data-theme="dark"]')),
    css.slice(css.indexOf(':root[data-theme="dark"]')),
  ];
  const listed = Object.keys(tokens.colour.dark).sort();
  const declared = (block) => [...block.matchAll(/--([\w-]+):/g)].map((m) => m[1]).sort();
  const values = (block) => block.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("--") || line.startsWith("color-scheme"));
  for (const block of blocks) {
    assert.deepEqual(declared(block), listed);
    assert.match(block, /color-scheme: dark;/);
  }
  assert.deepEqual(values(blocks[0]), values(blocks[1]));
  for (const [name, value] of Object.entries(tokens.colour.dark)) {
    assert.notEqual(value, tokens.colour.light[name], `${name} repeats its light value`);
  }
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\n  :root:not\(\[data-theme="light"\]\) \{/);
});
