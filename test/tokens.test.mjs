import { test } from "node:test";
import assert from "node:assert/strict";
import { validate } from "../lib/tokens.mjs";

const base = () => ({ colour: { light: { bg: "#fff", fg: "#000" }, dark: { bg: "#000" } }, space: { s1: "4px" } });

test("tokens.json rules: dark lists only differences, names are unique, references exist", () => {
  assert.doesNotThrow(() => validate(base()));
  const repeat = base();
  repeat.colour.dark.fg = "#000";
  assert.throws(() => validate(repeat), /repeats the light value/);
  const orphan = base();
  orphan.colour.dark.extra = "#123";
  assert.throws(() => validate(orphan), /no light value/);
  const twice = base();
  twice.radius = { s1: "6px" };
  assert.throws(() => validate(twice), /in both space and radius/);
  const dangling = base();
  dangling.layout = { gutter: "{s9}" };
  assert.throws(() => validate(dangling), /unknown token "s9"/);
});
