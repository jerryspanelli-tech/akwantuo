#!/usr/bin/env node
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  throw new Error("Usage: node scripts/validate-greater-accra-roads.mjs <roads.geojson>");
}
const collection = JSON.parse(readFileSync(file, "utf8"));
if (collection.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
  throw new Error("Road extract must be a GeoJSON FeatureCollection");
}

const bounds = { west: -0.8, south: 5.2, east: 0.7, north: 6.3 };
const classes = new Map();
const ids = new Set();
let missingNames = 0;
let coordinateCount = 0;

function visitLine(line, featureIndex) {
  if (!Array.isArray(line) || line.length < 2) {
    throw new Error(`Feature ${featureIndex} contains a line with fewer than two coordinates`);
  }
  let intersectsExtractBounds = false;
  for (const point of line) {
    if (!Array.isArray(point) || point.length < 2 ||
        !Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
      throw new Error(`Feature ${featureIndex} contains an invalid WGS84 coordinate`);
    }
    const [lon, lat] = point;
    coordinateCount += 1;
    if (lon >= bounds.west && lon <= bounds.east && lat >= bounds.south && lat <= bounds.north) {
      intersectsExtractBounds = true;
    }
  }
  if (!intersectsExtractBounds) {
    throw new Error(`Feature ${featureIndex} does not intersect the requested Greater Accra extract bounds`);
  }
}

for (const [index, feature] of collection.features.entries()) {
  if (!feature || feature.type !== "Feature" || !feature.properties ||
      typeof feature.properties.highway !== "string") {
    throw new Error(`Feature ${index} is missing its OSM highway classification`);
  }
  if (typeof feature.id !== "string" || ids.has(feature.id)) {
    throw new Error(`Feature ${index} has a missing or duplicate OSM feature ID`);
  }
  ids.add(feature.id);
  if (feature.geometry?.type === "LineString") {
    visitLine(feature.geometry.coordinates, index);
  } else if (feature.geometry?.type === "MultiLineString") {
    for (const line of feature.geometry.coordinates) visitLine(line, index);
  } else {
    throw new Error(`Feature ${index} is not a road LineString or MultiLineString`);
  }
  classes.set(feature.properties.highway, (classes.get(feature.properties.highway) ?? 0) + 1);
  if (typeof feature.properties.name !== "string" || !feature.properties.name.trim()) missingNames += 1;
}

if (collection.features.length < 20000) {
  throw new Error(`Unexpectedly small road extract: ${collection.features.length} features; expected at least 20,000 for the Greater Accra coverage window`);
}
const summary = {
  featureCount: collection.features.length,
  coordinateCount,
  distinctHighwayClasses: classes.size,
  missingNameFeatures: missingNames,
  missingNamePercent: Number((missingNames / collection.features.length * 100).toFixed(2)),
  highwayClassCounts: Object.fromEntries([...classes.entries()].sort((a, b) => b[1] - a[1])),
  sourceBoundsWgs84: bounds,
  geometryCrs: "EPSG:4326 (WGS 84)",
  note: "OSM community data; geometry is reference input, not a surveyed or authoritative road alignment."
};
console.log(JSON.stringify(summary, null, 2));
