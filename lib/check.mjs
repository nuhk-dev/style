// The Nuhk style check. Finds raw colours, raw lengths and inline styles in a client's
// source, so every look comes from nuhk-dev/style. No config and no allowlist: a file is
// skipped only when its first line is the generated-file marker.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { MARKER_CSS, MARKER_HTML, loadTokens, breakpoints } from "./tokens.mjs";

const CSS_EXT = new Set([".css", ".scss", ".less"]);
const HTML_EXT = new Set([".html", ".htm"]);
const JS_EXT = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts"]);
const JSON_EXT = new Set([".json"]);
const SKIP_DIRS = new Set(["node_modules"]);
const SKIP_FILES = new Set(["package-lock.json"]);

// The breakpoint widths, as written in tokens.json (e.g. "600px"). CSS cannot read a custom
// property inside @media, so these exact widths, and only these, may be written out there.
const BREAKPOINTS = new Set(breakpoints(loadTokens()).map(([, value]) => value));

// CSS named colours. transparent and currentcolor are not palette values, so they are allowed.
const NAMED = new Set(
  ("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown " +
    "burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid " +
    "darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro " +
    "ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki " +
    "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow " +
    "lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine " +
    "mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise " +
    "mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab " +
    "orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru " +
    "pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan " +
    "teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen").split(" ")
);

const HEX = /(?<![\w&.$-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;
const COLOUR_FN_CSS = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/gi;
// In scripts, lab(), lch() and color() are too likely to be ordinary function names.
const COLOUR_FN = /(?<![\w-])(?:rgba?|hsla?|hwb|oklab|oklch)\s*\(/gi;
const LENGTH = /(?<![\w.#]|\w-)(\d*\.?\d+)(px|rem|em)(?![\w-])/gi;
const WORD = /(?<![\w#-])[a-z]+(?![\w(-])/gi;
// A property or attribute that takes a colour, followed by a quoted value.
const COLOUR_KEY = /\b([\w-]*(?:colou?r|background|fill|stroke|border|outline|shadow|tint)[\w-]*)["']?\s*[:=]\s*\{?\s*(["'`])([a-z]+)\2/gi;

// ---- Text helpers ----------------------------------------------------------

const blank = (text) => text.replace(/[^\n]/g, " ");

// Line number of an index in a text.
function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

// Replaces /* */ comments with spaces, keeping line numbers.
function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, blank);
}

function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, blank);
}

const REGEX_AFTER = new Set(["return", "typeof", "case", "do", "else", "in", "of", "yield", "await", "void", "delete"]);

// Replaces JS comments with spaces, leaving strings, templates and regex literals in place.
function stripJsComments(text) {
  let out = "";
  let i = 0;
  let last = ""; // last significant character, to tell a regex from a division
  let word = ""; // last word, for return /re/ and the like
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === "/" && next === "/") {
      const end = text.indexOf("\n", i);
      const stop = end === -1 ? text.length : end;
      out += blank(text.slice(i, stop));
      i = stop;
    } else if (c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      out += blank(text.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
      last = c;
    } else if (c === "/" && (last === "" || "(,=:[!&|?{};+-*%<>~^".includes(last) || REGEX_AFTER.has(word))) {
      let j = i + 1;
      let inClass = false;
      while (j < text.length && text[j] !== "\n" && (inClass || text[j] !== "/")) {
        if (text[j] === "\\") j++;
        else if (text[j] === "[") inClass = true;
        else if (text[j] === "]") inClass = false;
        j++;
      }
      out += text.slice(i, j + 1);
      i = j + 1;
      last = "/";
    } else {
      out += c;
      if (/[\w$]/.test(c)) word = /[\w$]/.test(text[i - 1] ?? "") ? word + c : c;
      else if (!/\s/.test(c)) word = "";
      if (!/\s/.test(c)) last = /[\w$)\]]/.test(c) ? "a" : c;
      i++;
    }
  }
  return out;
}

// Replaces every var(...) with spaces, so its fallback is not read as a raw value.
function blankVars(text) {
  let out = text;
  for (const m of text.matchAll(/\bvar\(/g)) {
    let depth = 0;
    let end = m.index + 3;
    for (; end < out.length; end++) {
      if (out[end] === "(") depth++;
      else if (out[end] === ")" && --depth === 0) break;
    }
    out = out.slice(0, m.index) + blank(out.slice(m.index, end + 1)) + out.slice(end + 1);
  }
  return out;
}

// ---- Rules -----------------------------------------------------------------

function colourLiterals(text, offset, report, fn = COLOUR_FN) {
  for (const m of text.matchAll(HEX)) report(offset + m.index, `raw colour ${m[0]}; use a token`);
  for (const m of text.matchAll(fn)) report(offset + m.index, `raw colour ${m[0].replace(/\s*\($/, "")}(); use a token`);
}

function namedColourAfterKey(text, offset, report) {
  for (const m of text.matchAll(COLOUR_KEY)) {
    if (NAMED.has(m[3].toLowerCase())) report(offset + m.index, `raw colour "${m[3]}"; use a token`);
  }
}

// CSS: colours and lengths in declaration values and at-rule conditions.
function checkCss(text, offset, report) {
  const clean = stripCssComments(text);
  for (const m of clean.matchAll(/([-\w]+)\s*:([^;{}]*)(?=[;}])/g)) {
    checkCssValue(m[2], offset + m.index + m[0].length - m[2].length, report);
  }
  for (const m of clean.matchAll(/@(media|container|supports)[^{]*/g)) {
    for (const l of m[0].matchAll(LENGTH)) {
      if (m[1] === "media" && BREAKPOINTS.has(l[0])) continue;
      const reason = m[1] === "media" ? `raw length ${l[0]}; use a breakpoint (${[...BREAKPOINTS].join(" or ")})` : `raw length ${l[0]}; use a token`;
      report(offset + m.index + l.index, reason);
    }
  }
}

function checkCssValue(value, offset, report) {
  colourLiterals(value, offset, report, COLOUR_FN_CSS);
  for (const w of value.matchAll(WORD)) {
    if (NAMED.has(w[0].toLowerCase())) report(offset + w.index, `raw colour ${w[0]}; use a token`);
  }
  const outsideVars = blankVars(value);
  for (const l of outsideVars.matchAll(LENGTH)) {
    if (Number(l[1]) !== 0) report(offset + l.index, `raw length ${l[0]}; use var(--token)`);
  }
}

function checkHtml(text, report) {
  const clean = stripHtmlComments(text);
  // <style> elements: flagged, and their CSS checked too.
  for (const m of clean.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    report(m.index, "<style> element; use the generated stylesheet");
    checkCss(m[1], m.index + m[0].indexOf(">") + 1, report);
  }
  for (const m of clean.matchAll(/<[a-z][\w-]*\b[^>]*?\sstyle\s*=/gi)) {
    report(m.index + m[0].search(/\sstyle\s*=$/i) + 1, "inline style attribute; use a class");
  }
  const noStyles = clean.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, blank);
  colourLiterals(noStyles, 0, report);
  namedColourAfterKey(noStyles, 0, report);
}

function checkJs(text, report) {
  const clean = stripJsComments(text);
  colourLiterals(clean, 0, report);
  namedColourAfterKey(clean, 0, report);
  // JSX style={{ ... }} object literal.
  for (const m of clean.matchAll(/\bstyle\s*=\s*\{\s*\{/g)) report(m.index, "inline style object; use a class or a theme style");
  // An HTML style attribute written out in a string, with its own declarations.
  // style="' + emailStyle(...) and style="${emailStyle(...)}" are generated, so they pass.
  for (const m of clean.matchAll(/\bstyle\s*=\s*\\?(["'])([^"'$]*)/g)) {
    if (m[2].includes(":")) report(m.index, "inline style attribute; use a class or emailStyle()");
  }
}

function checkJson(text, report) {
  colourLiterals(text, 0, report);
  namedColourAfterKey(text, 0, report);
}

// ---- Files -----------------------------------------------------------------

export function isGenerated(text) {
  const first = text.split("\n", 1)[0].trim();
  return first === MARKER_CSS || first === MARKER_HTML;
}

// Problems in one file's text: [{ line, reason }], sorted by line.
export function checkText(text, ext) {
  if (isGenerated(text)) return [];
  const found = new Map();
  const report = (index, reason) => {
    const line = lineOf(text, index);
    found.set(`${line}\0${reason}`, { line, reason });
  };
  if (CSS_EXT.has(ext)) checkCss(text, 0, report);
  else if (HTML_EXT.has(ext)) checkHtml(text, report);
  else if (JS_EXT.has(ext)) checkJs(text, report);
  else if (JSON_EXT.has(ext)) checkJson(text, report);
  return [...found.values()].sort((a, b) => a.line - b.line);
}

export const CHECKED_EXTENSIONS = [...CSS_EXT, ...HTML_EXT, ...JS_EXT, ...JSON_EXT];

function walk(path, files) {
  const stat = statSync(path);
  if (stat.isFile()) {
    files.push(path);
    return;
  }
  for (const name of readdirSync(path).sort()) {
    if (name.startsWith(".") || SKIP_DIRS.has(name)) continue;
    walk(join(path, name), files);
  }
}

// Checks paths; returns { problems: ["file:line: reason"], files: count, missing: [path] }.
export function checkPaths(paths, { cwd = process.cwd(), requireAll = true } = {}) {
  const files = [];
  const missing = [];
  for (const path of paths) {
    try {
      statSync(join(cwd, path));
    } catch {
      missing.push(path);
      continue;
    }
    walk(join(cwd, path), files);
  }
  const problems = [];
  let checked = 0;
  for (const file of files) {
    const ext = extname(file).toLowerCase();
    if (!CHECKED_EXTENSIONS.includes(ext) || SKIP_FILES.has(file.split(/[\\/]/).pop())) continue;
    checked++;
    for (const { line, reason } of checkText(readFileSync(file, "utf8"), ext)) {
      problems.push(`${relative(cwd, file) || file}:${line}: ${reason}`);
    }
  }
  return { problems, files: checked, missing: requireAll ? missing : [] };
}
