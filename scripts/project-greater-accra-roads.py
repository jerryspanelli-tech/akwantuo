#!/usr/bin/env python3
"""Project the Greater Accra OSM road extract into a local metric reference frame.

This is a GIS preparation step only. Its origin is a convenient Accra reference
point, not a surveyed game-world control point. Fit multiple verified landmarks
before using these coordinates as PlayCanvas world positions.
"""
from __future__ import annotations

import gzip
import json
import math
import sys
from collections import Counter
from pathlib import Path

from pyproj import Transformer

if len(sys.argv) != 3:
    raise SystemExit("Usage: project-greater-accra-roads.py input.geojson output.geojson.gz")

source = Path(sys.argv[1])
destination = Path(sys.argv[2])
document = json.loads(source.read_text(encoding="utf-8"))
if document.get("type") != "FeatureCollection" or not isinstance(document.get("features"), list):
    raise SystemExit("Input must be a GeoJSON FeatureCollection")

# UTM zone 30N covers Accra. This origin is only for convenient local metres.
transformer = Transformer.from_crs("EPSG:4326", "EPSG:32630", always_xy=True)
origin_easting, origin_northing = transformer.transform(-0.1969, 5.6037)

counts: Counter[str] = Counter()
lengths: Counter[str] = Counter()
missing_names = 0
coordinate_count = 0
bounds = [math.inf, math.inf, -math.inf, -math.inf]
projected_features = []

for index, feature in enumerate(document["features"]):
    properties = feature.get("properties") or {}
    highway = properties.get("highway")
    geometry = feature.get("geometry") or {}
    if not isinstance(highway, str) or geometry.get("type") not in ("LineString", "MultiLineString"):
        raise SystemExit(f"Feature {index}: invalid road classification or geometry")

    source_lines = [geometry["coordinates"]] if geometry["type"] == "LineString" else geometry["coordinates"]
    projected_lines = []
    feature_length = 0.0
    for line in source_lines:
        projected_line = []
        previous = None
        for coordinate in line:
            if len(coordinate) < 2:
                raise SystemExit(f"Feature {index}: malformed coordinate")
            easting, northing = transformer.transform(float(coordinate[0]), float(coordinate[1]))
            x = easting - origin_easting
            z = origin_northing - northing
            if not math.isfinite(x) or not math.isfinite(z):
                raise SystemExit(f"Feature {index}: projection produced a non-finite coordinate")
            projected_line.append([round(x, 3), round(z, 3)])
            bounds[0] = min(bounds[0], x)
            bounds[1] = min(bounds[1], z)
            bounds[2] = max(bounds[2], x)
            bounds[3] = max(bounds[3], z)
            coordinate_count += 1
            if previous is not None:
                feature_length += math.hypot(x - previous[0], z - previous[1])
            previous = (x, z)
        if len(projected_line) < 2:
            raise SystemExit(f"Feature {index}: projected line has fewer than two points")
        projected_lines.append(projected_line)

    geometry_out = (
        {"type": "LineString", "coordinates": projected_lines[0]}
        if geometry["type"] == "LineString"
        else {"type": "MultiLineString", "coordinates": projected_lines}
    )
    projected_features.append({
        "type": "Feature",
        "id": feature.get("id"),
        "geometry": geometry_out,
        "properties": properties,
    })
    counts[highway] += 1
    lengths[highway] += feature_length
    if not isinstance(properties.get("name"), str) or not properties["name"].strip():
        missing_names += 1

if len(projected_features) < 20_000:
    raise SystemExit("Projected extract unexpectedly contains fewer than 20,000 road features")

output = {
    "type": "FeatureCollection",
    "metadata": {
        "source": "Geofabrik Ghana latest OpenStreetMap PBF",
        "sourceCrs": "EPSG:4326",
        "projectedCrs": "EPSG:32630 (WGS 84 / UTM zone 30N)",
        "coordinateConvention": "local X east metres; local Z south metres",
        "originWgs84": {"longitude": -0.1969, "latitude": 5.6037},
        "originNote": "Convenience origin only; not a surveyed game-world control point.",
        "gameWorldAlignment": "NOT ALIGNED; requires multiple verified geographic control points.",
        "licence": "OpenStreetMap ODbL 1.0; attribution and share-alike obligations apply.",
    },
    "features": projected_features,
}
destination.parent.mkdir(parents=True, exist_ok=True)
with destination.open("wb") as raw:
    with gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=6, mtime=0) as compressed:
        compressed.write(json.dumps(output, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))

report = {
    "featureCount": len(projected_features),
    "coordinateCount": coordinate_count,
    "highwayClassCount": len(counts),
    "highwayFeatureCounts": dict(counts.most_common()),
    "highwayLengthKm": {key: round(value / 1000, 3) for key, value in lengths.most_common()},
    "missingNameFeatures": missing_names,
    "missingNamePercent": round(missing_names / len(projected_features) * 100, 2),
    "localMetricBoundsMetres": {
        "minX": round(bounds[0], 3), "minZ": round(bounds[1], 3),
        "maxX": round(bounds[2], 3), "maxZ": round(bounds[3], 3),
    },
    "projection": "EPSG:32630; local X east and Z south relative to (-0.1969, 5.6037)",
    "gameWorldAlignment": "NOT ALIGNED; geographic control-point fit is still required.",
    "output": str(destination),
}
report_path = destination.with_suffix(destination.suffix + ".report.json")
report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, indent=2))
