import test from "node:test";
import assert from "node:assert/strict";
import { createPropertyInteractablesFromAsset } from "./propertyAssetManifestRuntime.js";

function asset(nodes) {
  return {
    findByName(name) {
      const position = nodes[name];
      return position ? { getPosition: () => position } : null;
    }
  };
}

const manifest = {
  propertyId: "asset-villa-01",
  propertyName: "East Legon Villa",
  entrances: [
    { entranceId: "front-gate", entranceName: "Front Gate", nodeName: "Entrance_Front_Gate", radius: 3 },
    { entranceId: "main-door", entranceName: "Main Door", nodeName: "Entrance_Main_Door", radius: 2.5 }
  ]
};

test("resolves entrance targets from named nodes in the placed asset world transform", () => {
  const targets = createPropertyInteractablesFromAsset(asset({
    Entrance_Front_Gate: { x: 120, y: 0, z: -40 },
    Entrance_Main_Door: { x: 124, y: 0, z: -35 }
  }), manifest);
  assert.deepEqual(targets.map(({ id, x, z }) => ({ id, x, z })), [
    { id: "property:asset-villa-01:front-gate", x: 120, z: -40 },
    { id: "property:asset-villa-01:main-door", x: 124, z: -35 }
  ]);
});

test("rejects missing named nodes rather than falling back to the building centre", () => {
  assert.throws(() => createPropertyInteractablesFromAsset(asset({
    Entrance_Front_Gate: { x: 120, y: 0, z: -40 }
  }), manifest), /missing authored entrance node: Entrance_Main_Door/);
});

test("rejects invalid node world coordinates", () => {
  assert.throws(() => createPropertyInteractablesFromAsset(asset({
    Entrance_Front_Gate: { x: Number.NaN, y: 0, z: -40 },
    Entrance_Main_Door: { x: 124, y: 0, z: -35 }
  }), manifest), /invalid world coordinates/);
});

test("rejects empty manifests and missing asset roots", () => {
  assert.throws(() => createPropertyInteractablesFromAsset(null, manifest), /asset root/);
  assert.throws(() => createPropertyInteractablesFromAsset(asset({}), {
    ...manifest, entrances: []
  }), /at least one entrance/);
});

test("rejects collisions with already registered interaction IDs", () => {
  assert.throws(() => createPropertyInteractablesFromAsset(asset({
    Entrance_Front_Gate: { x: 120, y: 0, z: -40 },
    Entrance_Main_Door: { x: 124, y: 0, z: -35 }
  }), manifest, new Set(["property:asset-villa-01:front-gate"])), /already exists/);
});
