import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spook, spookVariants, spookLabels } from "../dist/spook.js";
import { loadArt, prepareArt } from "../lib/spook.mjs";
import { loadTokens, colours } from "./helpers.mjs";

const tokens = loadTokens();
const source = loadArt();
const sourceText = readFileSync(new URL("../art/spook.json", import.meta.url), "utf8");
const dist = new URL("../dist/spook/", import.meta.url);
const VARIANTS = ["base", "detector", "alerts", "alarm", "notify", "recorder", "export", "live", "talk", "auth", "settings", "health", "assistant", "asleep", "offline"];
const HEX = /#[0-9a-f]{3,8}\b/i;
const KEYHOLE = "M100 128a9 9 0 0 1 5 16.5l5 19.5h-20l5-19.5a9 9 0 0 1 5-16.5z";
const DISC = /<circle cx="100" cy="148" r="20" fill="([^"]+)"\/>/;

// Every fill and stroke value in an SVG string.
const paints = (svg) => [...svg.matchAll(/\s(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]);

test("every variant from the character sheet renders, with its label", () => {
  assert.deepEqual(spookVariants, VARIANTS);
  for (const variant of VARIANTS) {
    const svg = spook(variant);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 200 200" role="img" aria-label="[^"]+">.*<\/svg>$/, variant);
    assert.ok(svg.includes(`aria-label="${spookLabels[variant].replaceAll('"', "&quot;")}"`), variant);
    for (const mode of ["light", "dark"]) {
      const file = readFileSync(new URL(`${variant}-${mode}.svg`, dist), "utf8");
      assert.equal(file.split("\n")[1], spook(variant, { mode, bake: true }), `${variant}-${mode}.svg`);
    }
  }
  assert.equal(spookLabels.base, "The Nuhk spook");
  assert.equal(spookLabels.offline, "Can't reach Nuhk");
});

test("the label can be changed or hidden", () => {
  assert.match(spook("alarm", { label: "Alarm: front door" }), /role="img" aria-label="Alarm: front door"/);
  const hidden = spook("alarm", { hidden: true });
  assert.match(hidden, /aria-hidden="true"/);
  assert.doesNotMatch(hidden, /role=|aria-label=/);
  assert.match(spook("base", { label: 'a "quoted" <name>' }), /aria-label="a &quot;quoted&quot; &lt;name&gt;"/);
});

test("non-baked output has no hex: colours are var(--token)", () => {
  const names = new Set(Object.keys(colours(tokens, "light")));
  for (const variant of VARIANTS) {
    for (const size of [undefined, 24]) {
      const svg = spook(variant, { size });
      assert.doesNotMatch(svg, HEX, variant);
      for (const value of paints(svg)) {
        if (value === "none") continue;
        const m = /^var\(--([\w-]+)\)$/.exec(value);
        assert.ok(m && names.has(m[1]), `${variant}: ${value} is not a colour token`);
      }
    }
  }
});

test("baked output uses only token values, from the right mode", () => {
  for (const mode of ["light", "dark"]) {
    const allowed = new Set(Object.values(colours(tokens, mode)));
    for (const variant of VARIANTS) {
      for (const size of [undefined, 24]) {
        const svg = spook(variant, { mode, bake: true, size });
        assert.doesNotMatch(svg, /var\(/, variant);
        for (const value of paints(svg)) assert.ok(value === "none" || allowed.has(value), `${mode} ${variant}: ${value} is not a ${mode} token value`);
      }
    }
  }
});

test("baked dark differs from light exactly where the tokens differ", () => {
  const light = colours(tokens, "light");
  const dark = colours(tokens, "dark");
  for (const variant of VARIANTS) {
    const used = [...new Set(paints(spook(variant)).filter((v) => v !== "none").map((v) => v.slice(6, -1)))];
    const lightSvg = spook(variant, { bake: true });
    const darkSvg = spook(variant, { mode: "dark", bake: true });
    // Swapping each light value for its dark value, token by token, gives the dark file.
    const expected = used.some((n) => light[n] !== dark[n]);
    assert.equal(lightSvg !== darkSvg, expected, variant);
    let swapped = spook(variant);
    for (const n of used) swapped = swapped.replaceAll(`"var(--${n})"`, `"${dark[n]}"`);
    assert.equal(darkSvg, swapped, variant);
  }
  // The hat edge is the one body colour that changes, so every variant differs.
  assert.notEqual(light["hat-edge"], dark["hat-edge"]);
  assert.match(spook("base", { mode: "dark", bake: true }), new RegExp(`stroke="${dark["hat-edge"]}"`));
});

test("below 32 px the emblem is a plain disc, coloured only for a status", () => {
  for (const variant of VARIANTS) {
    const big = spook(variant, { size: 32 });
    const small = spook(variant, { size: 31 });
    assert.match(big, /width="32" height="32"/);
    assert.doesNotMatch(big, DISC, variant);
    assert.match(small, DISC, variant);
    // The body is the same; only the emblem is swapped for the disc.
    assert.equal(small.match(/<path/g).length, spook("base", { size: 16 }).match(/<path/g).length, variant);
  }
  assert.ok(spook("base", { size: 32 }).includes(KEYHOLE));
  assert.ok(!spook("base", { size: 31 }).includes(KEYHOLE));
  assert.equal(spook("detector", { size: 24 }).match(DISC)[1], "var(--hat)");
  assert.equal(spook("alerts", { size: 24 }).match(DISC)[1], "var(--warn-fill)");
  assert.equal(spook("alarm", { size: 24 }).match(DISC)[1], "var(--crit-fill)");
  assert.equal(spook("alarm", { size: 16, bake: true }).match(DISC)[1], colours(tokens, "light")["crit-fill"]);
  assert.doesNotMatch(spook("base"), DISC, "no size means full size");
});

test("the body drawing exists once in the source, and every output is built from it", () => {
  const body = prepareArt(source, tokens).art.body;
  for (const el of source.body) {
    if (!el.d) continue;
    assert.equal(sourceText.split(el.d).length - 1, 1, `${el.d} appears more than once in art/spook.json`);
  }
  assert.equal(sourceText.split(source.body[0].d).length - 1, 1);
  const js = readFileSync(new URL("../dist/spook.js", import.meta.url), "utf8");
  assert.equal(js.split(source.body[0].d).length - 1, 1, "dist/spook.js holds the drawing once");
  for (const variant of VARIANTS) assert.ok(spook(variant).includes(source.body[0].d), variant);
  assert.equal(body.length, source.body.length);
  assert.ok(!sourceText.includes("#"), "art/spook.json names tokens, never values");
});

test("the favicon is the small base, with dark values under prefers-color-scheme", () => {
  const file = readFileSync(new URL("favicon.svg", dist), "utf8");
  const svg = file.split("\n")[1];
  assert.match(svg, DISC);
  assert.ok(!svg.includes(KEYHOLE));
  const style = /<style>svg\{([^}]*)\}@media \(prefers-color-scheme:dark\)\{svg\{([^}]*)\}\}<\/style>/.exec(svg);
  assert.ok(style, "favicon has its light and dark values inside");
  const light = colours(tokens, "light");
  const dark = colours(tokens, "dark");
  const props = (text) => Object.fromEntries(text.split(";").map((d) => d.slice(2).split(":")));
  for (const [name, value] of Object.entries(props(style[1]))) assert.equal(value, light[name], name);
  const darkProps = props(style[2]);
  assert.deepEqual(darkProps, { "hat-edge": dark["hat-edge"] });
  for (const value of paints(svg)) assert.ok(value === "none" || /^var\(--[\w-]+\)$/.test(value), value);
});

test("the renderer rejects what it can't draw", () => {
  assert.throws(() => spook("ghost"), /unknown variant/);
  assert.throws(() => spook("toString"), /unknown variant/);
  assert.throws(() => spook("base", { mode: "dim" }), /unknown mode/);
  assert.throws(() => spook("base", { size: 0 }), /size/);
  assert.throws(() => spook("base", { size: "16" }), /size/);
});

test("a value that is not a token fails the build", () => {
  const withColour = structuredClone(source);
  withColour.variants.base.emblem[0].fill = "#000";
  assert.throws(() => prepareArt(withColour, tokens), /not a colour token/);
  const withFont = structuredClone(source);
  withFont.variants.alerts.emblem[1]["font-family"] = "Comic Sans";
  assert.throws(() => prepareArt(withFont, tokens), /not a font token/);
  const withStatus = structuredClone(source);
  withStatus.variants.base.status = "meh";
  assert.throws(() => prepareArt(withStatus, tokens), /no colour for/);
});

test("LAYOUT.md lists every variant", () => {
  const layout = readFileSync(new URL("../LAYOUT.md", import.meta.url), "utf8");
  const section = layout.slice(layout.indexOf("## The spook"));
  for (const variant of VARIANTS) assert.match(section, new RegExp(`\\| \`${variant}\` \\|`), variant);
});
