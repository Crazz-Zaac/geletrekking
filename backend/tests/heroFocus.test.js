const test = require("node:test");
const assert = require("node:assert/strict");
const { _normalizeFocus } = require("../controllers/heroController");

test("focus numbers are rounded and kept between 0 and 100", () => {
  assert.equal(_normalizeFocus(50), 50);
  assert.equal(_normalizeFocus(30.6), 31);
  assert.equal(_normalizeFocus("42"), 42);
  assert.equal(_normalizeFocus(-5), 0);
  assert.equal(_normalizeFocus(140), 100);
  assert.equal(_normalizeFocus(0), 0);
});

test("invalid focus values are ignored", () => {
  for (const bad of [null, "", "abc", NaN, Infinity, {}, [], true]) {
    assert.equal(_normalizeFocus(bad), undefined, String(bad));
  }
});
