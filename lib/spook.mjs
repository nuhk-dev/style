// The spook: art/spook.json (the one drawing) and tokens.json in, dist/spook.js and dist/spook/ out.
// makeSpook is the only renderer. dist/spook.js carries its source text, and the build calls it
// for the baked files, so every output draws the spook the same way.

import { readFileSync } from "node:fs";
import { MARKER_CSS, MARKER_HTML, colours, flat, resolve } from "./tokens.mjs";

const json = (value) => JSON.stringify(value, null, 2);

// Attributes that name a token. Paint takes a colour (or "none"); the others are resolved to
// their value in every output, since fonts and weights are the same in light and dark.
const PAINT = ["fill", "stroke"];
const FIXED = { "font-family": "font", "font-weight": "weight" };

export function loadArt(path = new URL("../art/spook.json", import.meta.url)) {
  return JSON.parse(readFileSync(path, "utf8"));
}

// Checks the drawing against tokens.json, expands gear and ring into plain elements, and
// returns what the renderer needs: { art, values } with values holding only the colours used.
export function prepareArt(source, tokens) {
  const light = colours(tokens, "light");
  const all = flat(tokens, "light");
  const used = new Set();
  const paint = (name, where) => {
    if (name === "none") return name;
    if (!(name in light)) throw new Error(`art/spook.json: ${where} uses "${name}", which is not a colour token`);
    used.add(name);
    return name;
  };

  const expand = (el, where) => {
    const { el: tag, ...rest } = el;
    if (tag === "gear") {
      // A star of points alternating between outer and inner radius, as in the character sheet.
      const { cx, cy, points, outer, inner, ...attrs } = rest;
      let d = "";
      for (let i = 0; i < points; i++) {
        const a = (i * 2 * Math.PI) / points;
        const r = i % 2 ? inner : outer;
        d += (i ? "L" : "M") + (cx + r * Math.cos(a)).toFixed(1) + " " + (cy + r * Math.sin(a)).toFixed(1);
      }
      return expand({ el: "path", d: `${d}z`, ...attrs }, where);
    }
    if (tag === "ring") {
      // count dots of radius r, evenly round a circle of the given radius, the first at the top.
      const { cx, cy, count, radius, r, ...attrs } = rest;
      return Array.from({ length: count }, (_, i) => {
        const a = (((i * 360) / count - 90) * Math.PI) / 180;
        const dot = { el: "circle", cx: (cx + radius * Math.cos(a)).toFixed(1), cy: (cy + radius * Math.sin(a)).toFixed(1), r, ...attrs };
        return expand(dot, where)[0];
      });
    }
    const out = { el: tag };
    for (const [key, value] of Object.entries(rest)) {
      if (key === "children") out.children = value.flatMap((child) => expand(child, where));
      else if (PAINT.includes(key)) out[key] = paint(value, `${where} ${tag}.${key}`);
      else if (key in FIXED) {
        if (!(value in (tokens[FIXED[key]] ?? {}))) throw new Error(`art/spook.json: ${where} ${tag}.${key} uses "${value}", which is not a ${FIXED[key]} token`);
        out[key] = String(resolve(all[value], all)).replaceAll('"', "'");
      } else out[key] = value;
    }
    return [out];
  };

  const { status: discStatus, ...disc } = source.disc;
  const art = {
    viewBox: source.viewBox,
    smallBelow: source["small-below"],
    body: source.body.flatMap((el) => expand(el, "body")),
    disc: expand(disc, "disc")[0],
    discStatus: Object.fromEntries(Object.entries(discStatus).map(([status, name]) => [status, paint(name, `disc status ${status}`)])),
    variants: {},
  };
  for (const [name, variant] of Object.entries(source.variants)) {
    if (variant.status !== undefined && !(variant.status in art.discStatus)) {
      throw new Error(`art/spook.json: ${name} has status "${variant.status}", which the disc has no colour for`);
    }
    art.variants[name] = {
      label: variant.label,
      ...(variant.status === undefined ? {} : { status: variant.status }),
      ...(variant.opacity === undefined ? {} : { opacity: variant.opacity }),
      emblem: variant.emblem.flatMap((el) => expand(el, name)),
    };
  }
  const names = [...used].sort();
  const values = Object.fromEntries(
    ["light", "dark"].map((mode) => {
      const map = colours(tokens, mode);
      return [mode, Object.fromEntries(names.map((n) => [n, map[n]]))];
    })
  );
  return { art, values };
}

// The renderer. It must use nothing outside itself: its source text is copied into dist/spook.js.
export function makeSpook(art, values) {
  const PAINTED = new Set(["fill", "stroke"]);
  const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const draw = (el, paint) => {
    let attrs = "";
    for (const [key, value] of Object.entries(el)) {
      if (key === "el" || key === "text" || key === "children") continue;
      attrs += ` ${key}="${escape(PAINTED.has(key) ? paint(value) : value)}"`;
    }
    const inner = el.children ? el.children.map((child) => draw(child, paint)).join("") : el.text === undefined ? "" : escape(el.text);
    return inner ? `<${el.el}${attrs}>${inner}</${el.el}>` : `<${el.el}${attrs}/>`;
  };
  return function spook(variant, options = {}) {
    const { size, mode = "light", bake = false, label, hidden = false } = options;
    if (!Object.hasOwn(art.variants, variant)) throw new Error(`spook: unknown variant "${variant}"`);
    if (!Object.hasOwn(values, mode)) throw new Error(`spook: unknown mode "${mode}"`);
    if (size !== undefined && !(typeof size === "number" && size > 0)) throw new Error(`spook: size must be a number above 0`);
    const v = art.variants[variant];
    const paint = (name) => (name === "none" ? name : bake ? values[mode][name] : `var(--${name})`);
    // Below smallBelow px the emblem is a plain disc, coloured only when the variant has a status.
    const small = size !== undefined && size < art.smallBelow;
    const emblem = small ? [{ ...art.disc, fill: v.status === undefined ? art.disc.fill : art.discStatus[v.status] }] : v.emblem;
    const parts = [...art.body, ...emblem].map((el) => draw(el, paint)).join("");
    const content = v.opacity === undefined ? parts : `<g opacity="${v.opacity}">${parts}</g>`;
    const dims = size === undefined ? "" : ` width="${size}" height="${size}"`;
    const a11y = hidden ? ' aria-hidden="true"' : ` role="img" aria-label="${escape(label ?? v.label)}"`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}"${dims}${a11y}>${content}</svg>`;
  };
}

// ---- Outputs ---------------------------------------------------------------

export function spookJs(prepared) {
  return [
    MARKER_CSS,
    "// The Nuhk spook, built from art/spook.json and tokens.json.",
    "// spook(variant, { size, mode, bake, label, hidden }) returns an SVG string. Colours are var(--token)",
    "// unless bake is true, when they are the light or dark token values.",
    `const art = ${JSON.stringify(prepared.art)};`,
    `const values = ${json(prepared.values)};`,
    makeSpook.toString(),
    "export const spook = makeSpook(art, values);",
    "export const spookVariants = Object.keys(art.variants);",
    "export const spookLabels = Object.fromEntries(spookVariants.map((name) => [name, art.variants[name].label]));",
    "",
  ].join("\n");
}

export function spookDts(prepared) {
  const names = Object.keys(prepared.art.variants).map((name) => JSON.stringify(name));
  return [
    MARKER_CSS,
    `export type SpookVariant = ${names.join(" | ")};`,
    "export interface SpookOptions {",
    "  /** Width and height in px. Below 32 the emblem becomes a plain disc. Leave out to scale with the container. */",
    "  size?: number;",
    '  /** Which token values to bake in. Only used with bake: true. Default "light". */',
    '  mode?: "light" | "dark";',
    "  /** true: colours are hex values, for email, favicons, the app and anywhere CSS variables don't reach. */",
    "  bake?: boolean;",
    "  /** Overrides the variant's accessible label. */",
    "  label?: string;",
    "  /** true: aria-hidden, for a spook next to text that already says the same. */",
    "  hidden?: boolean;",
    "}",
    "export declare function spook(variant: SpookVariant, options?: SpookOptions): string;",
    "export declare const spookVariants: readonly SpookVariant[];",
    "export declare const spookLabels: { readonly [K in SpookVariant]: string };",
    "",
  ].join("\n");
}

// The favicon: the base at small size, one file for both themes. Its colours are custom
// properties set inside the SVG, with the dark values under prefers-color-scheme.
export function faviconSvg(prepared) {
  const spook = makeSpook(prepared.art, prepared.values);
  const svg = spook("base", { size: 16 });
  const names = [...new Set([...svg.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]))].sort();
  const { light, dark } = prepared.values;
  const props = (mode, only) => names.filter(only).map((n) => `--${n}:${prepared.values[mode][n]}`).join(";");
  const style = `<style>svg{${props("light", () => true)}}@media (prefers-color-scheme:dark){svg{${props("dark", (n) => dark[n] !== light[n])}}}</style>`;
  return svg.replace(/^(<svg[^>]*>)/, `$1${style}`);
}

export function spookFiles(prepared) {
  const spook = makeSpook(prepared.art, prepared.values);
  const files = { "spook.js": spookJs(prepared), "spook.d.ts": spookDts(prepared) };
  for (const name of Object.keys(prepared.art.variants)) {
    for (const mode of ["light", "dark"]) {
      files[`spook/${name}-${mode}.svg`] = `${MARKER_HTML}\n${spook(name, { mode, bake: true })}\n`;
    }
  }
  files["spook/favicon.svg"] = `${MARKER_HTML}\n${faviconSvg(prepared)}\n`;
  return files;
}
