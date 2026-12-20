import test from "node:test";
import assert from "node:assert/strict";
import { createPropertyEntranceInteractables } from "./propertyEntranceRegistryRuntime.js";

test("creates a game interaction from explicit property entrance placement data", () => {
  const [target] = createPropertyEntranceInteractables([{
    propertyId: "home-42",
    propertyName: "Royal Crest Estate",
    entranceId: "main-gate",
    entranceName: "Main Gate",
    x: 120.5,
    z: -88.25,
    radius: 3
  }]);
  assert.deepEqual(target, {
    id: "property:home-42:main-gate",
    label: "ENTER ROYAL CREST ESTATE · MAIN GATE",
    x: 120.5,
    z: -88.25,
    radius: 3,
    property: { propertyId: "home-42", entranceId: "main-gate" }
  });
});

test("supports multiple entrances without mixing their property IDs", () => {
  const targets = createPropertyEntranceInteractables([
    { propertyId: "home-1", propertyName: "Home One", entranceId: "front", entranceName: "Front Door", x: 0, z: 0 },
    { propertyId: "home-1", propertyName: "Home One", entranceId: "garage", entranceName: "Garage", x: 5, z: 0 }
  ]);
  assert.equal(targets.length, 2);
  assert.equal(targets[1].property.entranceId, "garage");
  assert.equal(targets[1].id, "property:home-1:garage");
});

test("rejects duplicate property entrance identities", () => {
  const placement = { propertyId: "home-1", propertyName: "Home", entranceId: "front", entranceName: "Front", x: 0, z: 0 };
  assert.throws(() => createPropertyEntranceInteractables([placement, placement]), /Duplicate property entrance/);
});

test("rejects invalid or missing coordinates instead of inventing door positions", () => {
  assert.throws(() => createPropertyEntranceInteractables([{
    propertyId: "home-1", propertyName: "Home", entranceId: "front", entranceName: "Front", x: NaN, z: 0
  }]), /finite world coordinates/);
});

test("rejects IDs that collide with existing world interactions", () => {
  assert.throws(() => createPropertyEntranceInteractables([
    { propertyId: "home-1", propertyName: "Home", entranceId: "front", entranceName: "Front", x: 0, z: 0 }
  ], new Set(["property:home-1:front"])), /already exists/);
});
