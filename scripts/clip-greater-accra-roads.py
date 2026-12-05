#!/usr/bin/env python3
"""Clip an OSM road extract to the OCHA Ghana Greater Accra admin-1 boundary."""
from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union

if len(sys.argv) != 4:
    raise SystemExit("Usage: clip-greater-accra-roads.py roads.geojson admin-boundaries.geojson.zip output.geojson")

roads_path, boundary_zip, output_path = map(Path, sys.argv[1:])
with zipfile.ZipFile(boundary_zip) as archive:
    # COD-AB archives bundle several administrative levels and auxiliary layers.
    # Select the standard admin-1 polygon layer explicitly (regions), not admin-2
    # districts, admin-0, edge-matched variants, or boundary line layers.
    geojson_names = [name for name in archive.namelist() if name.lower().endswith((".geojson", ".json"))]
    admin1_names = [
        name for name in geojson_names
        if Path(name).name.casefold() in ("gha_admin1.geojson", "gha_admin1.json")
    ]
    if len(admin1_names) != 1:
        raise SystemExit(
            "Expected exactly one standard Ghana admin-1 GeoJSON layer "
            f"(gha_admin1.geojson); found {admin1_names}; archive contains {geojson_names}"
        )
    boundary_document = json.loads(archive.read(admin1_names[0]))

matches = []
for feature in boundary_document.get("features", []):
    geometry = feature.get("geometry")
    if not geometry or geometry.get("type") not in ("Polygon", "MultiPolygon"):
        continue
    properties = feature.get("properties") or {}
    matching_fields = {
        key: value for key, value in properties.items()
        if isinstance(value, str) and "greater accra" in value.casefold()
    }
    if matching_fields:
        matches.append((feature, matching_fields))

if not matches:
    raise SystemExit("No polygon feature naming Greater Accra found in OCHA administrative boundary data")

boundary = unary_union([shape(feature["geometry"]) for feature, _ in matches])
if boundary.is_empty or boundary.area <= 0:
    raise SystemExit("Greater Accra administrative boundary geometry is empty or invalid")
if not boundary.is_valid:
    boundary = boundary.buffer(0)
if boundary.is_empty or not boundary.is_valid:
    raise SystemExit("Greater Accra boundary could not be repaired into a valid polygon")

source = json.loads(roads_path.read_text(encoding="utf-8"))
# Emit CRS/extent diagnostics before intersection so a source-axis or CRS mismatch
# is visible in CI rather than silently producing an empty regional extract.
road_geometries = [
    shape(feature["geometry"])
    for feature in source.get("features", [])
    if feature.get("geometry") and feature["geometry"].get("type") in ("LineString", "MultiLineString")
]
road_bounds = None
if road_geometries:
    bounds = [geometry.bounds for geometry in road_geometries]
    road_bounds = [
        min(item[0] for item in bounds), min(item[1] for item in bounds),
        max(item[2] for item in bounds), max(item[3] for item in bounds),
    ]
boundary_geometry = shape(matches[0][0]["geometry"])
if boundary_geometry.geom_type == "Polygon":
    sample_boundary_coordinate = list(boundary_geometry.exterior.coords[0])
else:
    sample_boundary_coordinate = list(boundary_geometry.geoms[0].exterior.coords[0])
sample_road_coordinate = (
    list(road_geometries[0].coords[0])
    if road_geometries[0].geom_type == "LineString"
    else list(road_geometries[0].geoms[0].coords[0])
) if road_geometries else None
sample_point = Point(-0.1718437, 5.6084679)  # OSM sample near central Accra
sample_boundary_point = Point(*sample_boundary_coordinate)
print(json.dumps({
    "diagnostic": "clip-input-extents",
    "boundaryBounds": list(boundary.bounds),
    "roadBounds": road_bounds,
    "boundaryMatchProperties": [fields for _, fields in matches],
    "boundaryCrsDeclaration": boundary_document.get("crs"),
    "roadCrsDeclaration": source.get("crs"),
    "sampleBoundaryCoordinate": sample_boundary_coordinate,
    "sampleRoadCoordinate": sample_road_coordinate,
    "boundaryCentroid": [boundary.centroid.x, boundary.centroid.y],
    "centralAccraPointCovered": boundary.covers(sample_point),
    "sampleBoundaryVertexCovered": boundary.covers(sample_boundary_point),
    "sampleRoadPointCovered": boundary.covers(Point(*sample_road_coordinate)) if sample_road_coordinate else None,
    "roadFeaturesIntersectingBoundary": sum(1 for geometry in road_geometries[:5000] if geometry.intersects(boundary)),
}, default=str))
kept = []
removed = 0
clipped = 0
for index, feature in enumerate(source.get("features", [])):
    geometry = feature.get("geometry")
    if not geometry or geometry.get("type") not in ("LineString", "MultiLineString"):
        removed += 1
        continue
    line = shape(geometry)
    if not line.intersects(boundary):
        removed += 1
        continue
    cut = line.intersection(boundary)
    if cut.is_empty:
        removed += 1
        continue
    parts = []
    def collect_lines(item):
        if item.geom_type == "LineString":
            # Coordinates are longitude/latitude degrees; 0.000005° is about 0.55 m here.
            if item.length >= 0.000005:
                parts.append(item)
        elif item.geom_type in ("MultiLineString", "GeometryCollection"):
            for child in item.geoms:
                collect_lines(child)
    collect_lines(cut)
    if not parts:
        removed += 1
        continue
    if cut.length + 0.0000001 < line.length:
        clipped += 1
    geometry_out = mapping(parts[0]) if len(parts) == 1 else mapping(unary_union(parts))
    feature_out = dict(feature)
    feature_out["geometry"] = geometry_out
    kept.append(feature_out)

if len(kept) < 1000:
    raise SystemExit(f"Boundary clip unexpectedly retained only {len(kept)} road features")

output = {
    "type": "FeatureCollection",
    "metadata": {
        "roadSource": "Geofabrik Ghana latest OpenStreetMap PBF",
        "boundarySource": "OCHA / Humanitarian Data Exchange, Ghana COD-AB administrative boundaries",
        "boundaryMatchProperties": [fields for _, fields in matches],
        "boundaryGeometryCrs": "EPSG:4326",
        "roadGeometryCrs": "EPSG:4326",
        "licences": [
            "OpenStreetMap data: ODbL 1.0",
            "OCHA COD-AB dataset: see HDX dataset terms",
        ],
        "note": "Community-mapped roads clipped to the OCHA Greater Accra admin-1 polygon; not a surveyed engineering road centreline dataset.",
    },
    "features": kept,
}
output_path.parent.mkdir(parents=True, exist_ok=True)
output_path.write_text(json.dumps(output, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
report = {
    "boundaryFeatureMatches": len(matches),
    "boundaryMatchProperties": [fields for _, fields in matches],
    "inputRoadFeatures": len(source.get("features", [])),
    "retainedRoadFeatures": len(kept),
    "removedRoadFeatures": removed,
    "clippedRoadFeatures": clipped,
    "boundarySource": "OCHA / HDX Ghana COD-AB administrative boundaries (admin-1)",
    "output": str(output_path),
}
report_path = output_path.with_suffix(output_path.suffix + ".report.json")
report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, indent=2))
