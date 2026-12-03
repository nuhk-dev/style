import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../scripts/build.mjs";
import { loadTokens, entries, colours, flat, resolve, themeValueOf, inTheme, breakpoints, MARKER_CSS, MARKER_HTML } from "./helpers.mjs";

const tokens = loadTokens();
const dist = new URL("../dist/", import.meta.url);

// Every file under a folder, as paths relative to it.
const filesIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name))).sort();

test("the build is deterministic and matches the committed dist/", () => {
  const a = mkdtempSync(join(tmpdir(), "nuhk-style-a-"));
  const b = mkdtempSync(join(tmpdir(), "nuhk-style-b-"));
  const first = build(a);
  const second = build(b);
  assert.deepEqual(first, second);
  assert.deepEqual(filesIn(a), filesIn(fileURLToPath(dist)), "dist/ has a missing or extra file; run npm run build");
  for (const name of filesIn(a)) {
    assert.equal(readFileSync(join(a, name), "utf8"), readFileSync(join(b, name), "utf8"), name);
    assert.equal(readFileSync(join(a, name), "utf8"), readFileSync(new URL(name, dist), "utf8"), `dist/${name} is stale; run npm run build`);
  }
});

test("every generated file starts with the marker", () => {
  for (const name of filesIn(fileURLToPath(dist))) {
    const marker = name.endsWith(".svg") ? MARKER_HTML : MARKER_CSS;
    assert.equal(readFileSync(new URL(name, dist), "utf8").split("\n", 1)[0], marker, name);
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
    const resolved = resolve(value, flat(tokens, "light"));
    if (!inTheme(group, resolved)) {
      assert.ok(!(name in exported), `${group}.${name} is not a fixed value and must not be in theme.js`);
      continue;
    }
    assert.ok(exported && name in exported, `${group}.${name} missing from theme.js`);
    const expected = group === "tracking" ? Number(resolved.replace(/em$/, "")) : themeValueOf(resolved);
    assert.equal(exported[name], expected, name);
  }
  assert.equal(theme.space.s4, 16);
  assert.equal(theme.space.s6, 32);
  assert.equal(theme.text["t-s"], 14);
  assert.equal(theme.tracking["ls-hero"], -0.045);
  assert.equal(theme.radius["r-m"], 8);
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

test("the Expo theme gets the fixed text sizes only", async () => {
  const theme = await import(new URL("theme.js", dist));
  assert.deepEqual(Object.keys(theme.text), ["t-xs", "t-s", "t-m", "t-l", "t-xl", "t-2xl"]);
  for (const value of Object.values(theme.text)) assert.equal(typeof value, "number");
});

test("media.css has one @custom-media per breakpoint, at the token's width", () => {
  const css = readFileSync(new URL("media.css", dist), "utf8");
  const lines = css.split("\n").filter((line) => line.startsWith("@custom-media"));
  const bps = breakpoints(tokens);
  assert.deepEqual(bps.map(([name]) => name), ["bp-medium", "bp-wide"]);
  assert.deepEqual(lines, bps.map(([name, value]) => `@custom-media --${name} (min-width: ${value});`));
  assert.deepEqual(lines, ["@custom-media --bp-medium (min-width: 600px);", "@custom-media --bp-wide (min-width: 1024px);"]);
});
