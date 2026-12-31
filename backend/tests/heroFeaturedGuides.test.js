const test = require("node:test");
const assert = require("node:assert/strict");
const { _normalizeFeaturedGuides: normalize } = require("../controllers/heroController");

test("keeps up to three unique, trimmed slugs in order", () => {
  assert.deepEqual(normalize([" a ", "b", "a", "", "c", "d"]), ["a", "b", "c"]);
});

test("ignores anything that is not a list of strings", () => {
  assert.deepEqual(normalize("a"), []);
  assert.deepEqual(normalize([1, null, "x"]), ["x"]);
});
