import test from "node:test";
import assert from "node:assert/strict";
import { authorizePropertyEntrance } from "./propertyEntryAuthorizationRuntime.js";

const allowed = { allowed: true, is_owner: true, reason: "owner" };

test("uses the server decision for the exact property and entrance", async () => {
  const calls = [];
  const result = await authorizePropertyEntrance({
    propertyId: "villa-01",
    entranceId: "front-gate",
    getSession: async () => ({ accessToken: "session" }),
    checkAccess: async (...args) => { calls.push(args); return allowed; }
  });
  assert.equal(result.status, "authorized");
  assert.deepEqual(calls, [[{ accessToken: "session" }, "villa-01", "front-gate"]]);
});

test("does not call the access RPC without a session", async () => {
  let checked = false;
  const result = await authorizePropertyEntrance({
    propertyId: "villa-01",
    entranceId: "front-gate",
    getSession: async () => null,
    checkAccess: async () => { checked = true; return allowed; }
  });
  assert.equal(result.status, "unauthenticated");
  assert.equal(checked, false);
});

test("denies a locked entrance even if a session exists", async () => {
  const result = await authorizePropertyEntrance({
    propertyId: "villa-01",
    entranceId: "front-gate",
    getSession: async () => ({}),
    checkAccess: async () => ({ allowed: false, is_owner: false, reason: "entrance_locked" })
  });
  assert.equal(result.status, "denied");
  assert.match(result.notice, /entrance is locked/i);
});

test("fails closed when the session lookup or RPC throws", async () => {
  const sessionFailure = await authorizePropertyEntrance({
    propertyId: "villa-01", entranceId: "front-gate",
    getSession: async () => { throw new Error("offline"); },
    checkAccess: async () => allowed
  });
  const rpcFailure = await authorizePropertyEntrance({
    propertyId: "villa-01", entranceId: "front-gate",
    getSession: async () => ({}),
    checkAccess: async () => { throw new Error("timeout"); }
  });
  assert.equal(sessionFailure.status, "error");
  assert.equal(rpcFailure.status, "error");
  assert.match(rpcFailure.notice, /Entry blocked/);
});

test("rejects missing property or entrance identities without contacting services", async () => {
  let called = false;
  const deps = { getSession: async () => { called = true; return {}; }, checkAccess: async () => allowed };
  assert.equal((await authorizePropertyEntrance({ ...deps, propertyId: "", entranceId: "gate" })).status, "blocked");
  assert.equal((await authorizePropertyEntrance({ ...deps, propertyId: "home", entranceId: "" })).status, "blocked");
  assert.equal(called, false);
});
