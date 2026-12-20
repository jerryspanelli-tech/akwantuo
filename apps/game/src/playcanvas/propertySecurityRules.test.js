import test from "node:test";
import assert from "node:assert/strict";
import { isPropertyEntryAllowed, propertyAccessNotice } from "./propertySecurityRules.js";
test("allows the registered owner", () => assert.equal(isPropertyEntryAllowed({ allowed: true, is_owner: true, reason: "owner" }), true));
test("allows a trusted guest only when the server grants entry", () => assert.equal(isPropertyEntryAllowed({ allowed: true, is_owner: false, reason: "trusted_guest" }), true));
test("blocks a trusted guest when a locked property has no override", () => assert.equal(isPropertyEntryAllowed({ allowed: false, is_owner: false, reason: "property_locked" }), false));
test("blocks an individually locked entrance", () => assert.equal(isPropertyEntryAllowed({ allowed: false, is_owner: false, reason: "entrance_locked" }), false));
test("blocks players with no grant", () => assert.equal(isPropertyEntryAllowed({ allowed: false, is_owner: false, reason: "no_permission" }), false));
test("fails closed for missing or malformed decisions", () => {
  assert.equal(isPropertyEntryAllowed(null), false);
  assert.equal(isPropertyEntryAllowed({ allowed: true, is_owner: false, reason: "unexpected" }), false);
});
test("provides a clear message for each denial reason", () => {
  assert.equal(propertyAccessNotice({ reason: "property_locked" }), "This property is locked by its owner.");
  assert.equal(propertyAccessNotice({ reason: "entrance_locked" }), "This entrance is locked by its owner.");
  assert.equal(propertyAccessNotice({ reason: "no_permission" }), "You do not have permission to enter this property.");
});
