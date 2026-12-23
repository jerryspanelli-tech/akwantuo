import test from "node:test";
import assert from "node:assert/strict";
import { validateAccountCredentials, validateAccountRegistration } from "../src/playcanvas/accountValidation.ts";

test("accepts a valid email with an eight-character password", () => {
  assert.equal(validateAccountCredentials(" player@example.com ", "password"), null);
});

test("rejects malformed email addresses", () => {
  assert.equal(validateAccountCredentials("not-an-email", "password"), "Enter a valid email address.");
});

test("rejects passwords shorter than eight characters", () => {
  assert.equal(validateAccountCredentials("player@example.com", "short"), "Your password must be at least 8 characters.");
});

test("requires a player name for registration", () => {
  assert.equal(validateAccountRegistration("player@example.com", "password", "  "), "Enter a player name to create your account.");
});

test("limits registration player names to forty characters", () => {
  assert.equal(validateAccountRegistration("player@example.com", "password", "x".repeat(41)), "Your player name must be 40 characters or fewer.");
});
