import { test } from "node:test";
import assert from "node:assert/strict";
import { envProblems } from "../src/server/env-check.ts";

const good = {
  BETTER_AUTH_SECRET: "x".repeat(44), DATABASE_URL: "postgres://h/db", APP_URL: "https://sagely.example",
  GEMINI_API_KEY: "k", RESEND_API_KEY: "k", EMAIL_FROM: "a@b.c", ANALYTICS_SALT: "s", ADMIN_EMAILS: "a@b.c",
};
test("a complete production config has no problems", () => {
  assert.deepEqual(envProblems(good), { errors: [], warnings: [] });
});
test("insecure or missing essentials stop the server", () => {
  assert.equal(envProblems({}).errors.length, 3);
  assert.equal(envProblems({ ...good, BETTER_AUTH_SECRET: "short" }).errors.length, 1);
  assert.equal(envProblems({ ...good, APP_URL: "http://sagely.example" }).errors.length, 1);
  assert.equal(envProblems({ ...good, APP_URL: "sagely.example" }).errors.length, 1);
  assert.equal(envProblems({ ...good, APP_URL: "http://localhost:3000" }).errors.length, 0);
});
test("missing optional features only warn", () => {
  const { errors, warnings } = envProblems({ ...good, GEMINI_API_KEY: "", RESEND_API_KEY: "" });
  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 3);
});
