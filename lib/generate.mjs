// Builds each target's form from tokens.json. Pure functions: tokens in, file text out.

import { MARKER_CSS, entries, colours, flat, resolve, cssValue, toPx, toMs, breakpoints } from "./tokens.mjs";
import { prepareArt, spookFiles } from "./spook.mjs";

const json = (value) => JSON.stringify(value, null, 2);

// ---- CSS custom properties -------------------------------------------------

export function tokensCss(tokens) {
  const rule = (name, value) => `  --${name}: ${cssValue(value)};`;
  const root = [
    "  color-scheme: light;",
    ...Object.entries(tokens.colour.light).map(([name, value]) => rule(name, value)),
    ...entries(tokens).map(([, name, value]) => rule(name, value)),
  ];
  // Dark values are built once and emitted in both places that choose dark.
  const dark = ["  color-scheme: dark;", ...Object.entries(tokens.colour.dark).map(([name, value]) => rule(name, value))];
  const indent = (lines) => lines.map((line) => `  ${line}`);
  return [
    MARKER_CSS,
    ":root {",
    ...root,
    "}",
    "@media (prefers-color-scheme: dark) {",
    '  :root:not([data-theme="light"]) {',
    ...indent(dark),
    "  }",
    "}",
    ':root[data-theme="dark"] {',
    ...dark,
    "}",
    "",
  ].join("\n");
}

// ---- Media queries -----------------------------------------------------------

// CSS cannot read a custom property inside @media, so breakpoints also get @custom-media
// names (for tools that support them). Pages that write the width out use exactly these values.
export function mediaCss(tokens) {
  return [
    MARKER_CSS,
    ...breakpoints(tokens).map(([name, value]) => `@custom-media --${name} (min-width: ${value});`),
    "",
  ].join("\n");
}

// ---- Theme module for the Expo app -----------------------------------------

// Theme export name for each tokens.json group.
const THEME_EXPORTS = {
  font: "fonts", text: "text", weight: "weight", leading: "leading", tracking: "tracking", space: "space",
  radius: "radius", size: "size", layout: "layout", motion: "motion", art: "art",
};

// Whether a token belongs in the theme. The app gets fixed text sizes only: a fluid size
// (clamp() on the viewport) has no meaning there.
export function inTheme(group, value) {
  if (group === "text") return toPx(value) !== null;
  return true;
}

// Tracking is in em, so the app gets a number to multiply by the font size.
function trackingValue(value) {
  const match = /^(-?\d*\.?\d+)(em)?$/.exec(String(value).trim());
  if (!match) throw new Error(`tokens.json: tracking "${value}" must be in em`);
  return Number(match[1]);
}

// Numbers for px, rem (at 16 px), durations (ms) and unitless values; strings otherwise.
export function themeValue(value) {
  if (typeof value === "number") return value;
  const px = toPx(value);
  if (px !== null) return px;
  const ms = toMs(value);
  if (ms !== null) return ms;
  if (/^-?\d*\.?\d+$/.test(value)) return Number(value);
  return value;
}

function themeData(tokens) {
  const all = { light: flat(tokens, "light"), dark: flat(tokens, "dark") };
  const data = { light: colours(tokens, "light"), dark: colours(tokens, "dark") };
  for (const [group, name] of Object.entries(THEME_EXPORTS)) {
    data[name] = Object.fromEntries(
      Object.entries(tokens[group] ?? {})
        .map(([key, value]) => [key, resolve(value, all.light)])
        .filter(([, value]) => inTheme(group, value))
        .map(([key, value]) => [key, group === "tracking" ? trackingValue(value) : themeValue(value)])
    );
  }
  // Shadows can name colours, so they differ by mode.
  data.shadow = Object.fromEntries(
    ["light", "dark"].map((mode) => [
      mode,
      Object.fromEntries(Object.entries(tokens.shadow ?? {}).map(([key, value]) => [key, resolve(value, all[mode])])),
    ])
  );
  return data;
}

export function themeJs(tokens) {
  const data = themeData(tokens);
  return [
    MARKER_CSS,
    "// Nuhk theme for the Expo app. Lengths are numbers in px (rem at 16 px), durations in ms, tracking in em",
    "// (multiply by the font size). Text sizes are the fixed ones only; the fluid sizes are for the web.",
    ...Object.entries(data).map(([name, value]) => `export const ${name} = ${json(value)};`),
    "",
  ].join("\n");
}

export function themeDts(tokens) {
  const data = themeData(tokens);
  const type = (value) => {
    if (typeof value !== "object") return typeof value;
    const fields = Object.entries(value).map(([key, inner]) => `${JSON.stringify(key)}: ${type(inner)}`);
    return `{ readonly ${fields.join("; readonly ")} }`;
  };
  return [
    MARKER_CSS,
    ...Object.entries(data).map(([name, value]) => `export declare const ${name}: ${type(value)};`),
    "",
  ].join("\n");
}

// ---- Email -----------------------------------------------------------------

// Words a template may use besides token names. They are CSS keywords, not values.
export const EMAIL_KEYWORDS = new Set(["0", "auto", "none", "solid", "block", "inline-block", "center", "underline"]);

// One template value ("0 0 s4", "hairline solid line") to an inline-safe CSS value.
function emailValue(source, all, element, property) {
  return String(source)
    .split(/\s+/)
    .map((part) => {
      if (EMAIL_KEYWORDS.has(part)) return part;
      if (!(part in all)) throw new Error(`templates/email.json: ${element}.${property} uses "${part}", which is not a token`);
      const value = resolve(all[part], all);
      const px = toPx(value);
      // Mail clients read px reliably; rem is converted at 16 px.
      if (px !== null) return `${px}px`;
      // Inline styles live in a double-quoted attribute, so font names take single quotes.
      return value.replaceAll('"', "'");
    })
    .join(" ");
}

export function emailStyles(tokens, template) {
  const styles = {};
  for (const mode of ["light", "dark"]) {
    const all = flat(tokens, mode);
    styles[mode] = {};
    for (const [element, declarations] of Object.entries(template)) {
      if (element.startsWith("$")) continue;
      styles[mode][element] = Object.entries(declarations)
        .map(([property, source]) => `${property}:${emailValue(source, all, element, property)};`)
        .join("");
    }
  }
  return styles;
}

export function emailJs(tokens, template) {
  const styles = emailStyles(tokens, template);
  const emailColours = { light: colours(tokens, "light"), dark: colours(tokens, "dark") };
  return [
    MARKER_CSS,
    "// Inline styles for Nuhk email, built from templates/email.json. Use emailStyle(name) as a style attribute value.",
    `const styles = ${json(styles)};`,
    `export const emailColours = ${json(emailColours)};`,
    "export const emailElements = Object.keys(styles.light);",
    'export function emailStyle(name, mode = "light") {',
    "  const set = styles[mode];",
    '  if (!set) throw new Error(`emailStyle: unknown mode "${mode}"`);',
    '  if (!Object.hasOwn(set, name)) throw new Error(`emailStyle: unknown element "${name}"`);',
    "  return set[name];",
    "}",
    "",
  ].join("\n");
}

export function emailDts(tokens, template) {
  const names = Object.keys(template).filter((key) => !key.startsWith("$"));
  const colourType = (mode) =>
    `{ readonly ${Object.keys(colours(tokens, mode)).map((key) => `${JSON.stringify(key)}: string`).join("; readonly ")} }`;
  return [
    MARKER_CSS,
    `export type EmailElement = ${names.map((name) => JSON.stringify(name)).join(" | ")};`,
    'export declare function emailStyle(name: EmailElement, mode?: "light" | "dark"): string;',
    "export declare const emailElements: readonly EmailElement[];",
    `export declare const emailColours: { readonly light: ${colourType("light")}; readonly dark: ${colourType("dark")} };`,
    "",
  ].join("\n");
}

// ---- Everything ------------------------------------------------------------

export function buildFiles(tokens, emailTemplate, spookArt) {
  return {
    "tokens.css": tokensCss(tokens),
    "media.css": mediaCss(tokens),
    "theme.js": themeJs(tokens),
    "theme.d.ts": themeDts(tokens),
    "email.js": emailJs(tokens, emailTemplate),
    "email.d.ts": emailDts(tokens, emailTemplate),
    ...spookFiles(prepareArt(spookArt, tokens)),
  };
}
