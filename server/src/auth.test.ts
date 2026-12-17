import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, issueToken, verifyPassword, verifyToken } from "./auth.js";
import { createThrottle } from "./throttle.js";

process.env.SESSION_SECRET = "s".repeat(32);

test("password hash verifies only the original password", async () => {
  const hash = await hashPassword("correct horse");
  assert.equal(await verifyPassword("correct horse", hash), true);
  assert.equal(await verifyPassword("wrong horse", hash), false);
});

test("token is rejected when expired or tampered with", () => {
  const token = issueToken("abc", 0);
  assert.equal(verifyToken(`Bearer ${token}`, 1), "abc");
  assert.equal(verifyToken(token), null);
  assert.equal(verifyToken(token.replace("abc", "abd"), 1), null);
});

test("throttle blocks after the limit and reopens after the window", () => {
  const throttle = createThrottle(2);
  assert.deepEqual([1, 2, 3].map(() => throttle.allow("k", 0)), [true, true, false]);
  assert.equal(throttle.allow("k", 16 * 60 * 1000), true);
});
