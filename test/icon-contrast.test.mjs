import test from "node:test";
import assert from "node:assert/strict";
import { needsWhiteIconBackground } from "../src/lib/icon-contrast.js";

test("white backing is used only when it improves a low-contrast icon", () => {
  const darkCard = [34, 38, 54];
  assert.equal(needsWhiteIconBackground([20, 20, 20, 255, 0, 0, 0, 0], darkCard), true);
  assert.equal(needsWhiteIconBackground([32, 32, 32, 192], darkCard), true);
  assert.equal(needsWhiteIconBackground([255, 255, 255, 255], darkCard), false);
  assert.equal(needsWhiteIconBackground([0, 0, 0, 0], darkCard), false);
  assert.equal(needsWhiteIconBackground([255, 255, 255, 255, 20, 20, 20, 255], darkCard), false);
});
