import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emailStyle, emailColours, emailElements } from "../dist/email.js";
import { EMAIL_KEYWORDS, emailStyles } from "../lib/generate.mjs";
import { loadTokens, flat, resolve, colours } from "./helpers.mjs";

const tokens = loadTokens();
const template = JSON.parse(readFileSync(new URL("../templates/email.json", import.meta.url), "utf8"));

// What one token becomes in an inline style.
function inline(value) {
  const rem = /^(\d*\.?\d+)rem$/.exec(value);
  return rem ? `${Number(rem[1]) * 16}px` : String(value).replaceAll('"', "'");
}

test("the template names token names only", () => {
  const all = flat(tokens, "light");
  for (const [element, declarations] of Object.entries(template)) {
    if (element.startsWith("$")) continue;
    for (const [property, source] of Object.entries(declarations)) {
      for (const part of source.split(/\s+/)) {
        assert.ok(EMAIL_KEYWORDS.has(part) || part in all, `${element}.${property}: "${part}" is not a token`);
      }
    }
  }
});

test("emailStyle uses token values only", () => {
  for (const mode of ["light", "dark"]) {
    const all = flat(tokens, mode);
    for (const element of emailElements) {
      const declarations = emailStyle(element, mode).split(";").filter(Boolean);
      assert.deepEqual(declarations.map((d) => d.split(":")[0]), Object.keys(template[element]));
      for (const declaration of declarations) {
        const property = declaration.slice(0, declaration.indexOf(":"));
        const expected = template[element][property]
          .split(/\s+/)
          .map((part) => (EMAIL_KEYWORDS.has(part) ? part : inline(resolve(all[part], all))))
          .join(" ");
        assert.equal(declaration.slice(property.length + 1), expected, `${mode} ${element}.${property}`);
      }
    }
  }
});

test("emailStyle covers what the website email uses today", () => {
  for (const name of ["body", "container", "heading", "text", "button", "link", "footer", "muted"]) {
    assert.ok(emailElements.includes(name), name);
  }
  assert.match(emailStyle("body"), /background:#eef1f6;color:#18223a;/);
  assert.match(emailStyle("container"), /max-width:540px;margin:0 auto;background:#fbfcfe;border:1px solid #cbd3e1;border-radius:12px;padding:24px;/);
  assert.equal(emailStyle("link"), "color:#3853b8;");
  assert.equal(emailStyle("link", "dark"), "color:#9db2ff;");
  assert.match(emailStyle("footer"), /color:#56627c;font-size:14px;line-height:1.5;/);
  assert.match(emailStyle("body"), /line-height:1.5;/);
});

test("emailStyle output is safe inside a double-quoted attribute", () => {
  for (const mode of ["light", "dark"]) for (const name of emailElements) assert.doesNotMatch(emailStyle(name, mode), /["<>]/);
});

test("emailStyle defaults to light and rejects unknown names and modes", () => {
  assert.equal(emailStyle("text"), emailStyle("text", "light"));
  assert.throws(() => emailStyle("nope"), /unknown element/);
  assert.throws(() => emailStyle("text", "dim"), /unknown mode/);
  assert.throws(() => emailStyle("toString"), /unknown element/);
});

test("emailColours are the token colours", () => {
  assert.deepEqual(emailColours, { light: colours(tokens, "light"), dark: colours(tokens, "dark") });
});

test("a template value that is not a token fails the build", () => {
  assert.throws(() => emailStyles(tokens, { text: { color: "#000" } }), /not a token/);
  assert.throws(() => emailStyles(tokens, { text: { padding: "16px" } }), /not a token/);
});
