#!/usr/bin/env python3
"""Build a compact, provenance-preserving Accra road/water GeoJSON from OSM PBF.

Requires osmium-tool on PATH. No network requests are made by this script.
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Iterable

ORIGIN_LAT = 5.60392
ORIGIN_LON = -0.16829
ORIGIN_X = 1700.0
ORIGIN_Z = 950.0
METRES_PER_DEGREE = 111320.0
WORLD_SCALE = 0.55
BOUNDS = (-0.36, 5.48, 0.08, 5.72)  # west, south, east, north
ATTRIBUTION = "© OpenStreetMap contributors"
COPYRIGHT_URL = "https://www.openstreetmap.org/copyright"


def project(lon: float, lat: float) -> list[float]:
    """Project WGS84 longitude/latitude into the calibrated game X/Z plane."""
    x = ORIGIN_X + (lon - ORIGIN_LON) * METRES_PER_DEGREE * math.cos(math.radians(ORIGIN_LAT)) * WORLD_SCALE
    z = ORIGIN_Z + (lat - ORIGIN_LAT) * METRES_PER_DEGREE * WORLD_SCALE
    return [round(x, 2), round(z, 2)]


def clip_segment(a: list[float], b: list[float], bounds: tuple[float, float, float, float]):
    """Liang-Barsky clip for a lon/lat segment; return clipped endpoints or None."""
    west, south, east, north = bounds
    dx, dy = b[0] - a[0], b[1] - a[1]
    p = (-dx, dx, -dy, dy)
    q = (a[0] - west, east - a[0], a[1] - south, north - a[1])
    lo, hi = 0.0, 1.0
    for pi, qi in zip(p, q):
        if pi == 0:
            if qi < 0:
                return None
            continue
        t = qi / pi
        if pi < 0:
            lo = max(lo, t)
        else:
            hi = min(hi, t)
        if lo > hi:
            return None
    return ([a[0] + lo * dx, a[1] + lo * dy],
            [a[0] + hi * dx, a[1] + hi * dy])


def clip_line(coords: Iterable[list[float]], bounds=BOUNDS) -> list[list[float]]:
    """Clip a line to the extraction rectangle, preserving disjoint inside pieces."""
    points = list(coords)
    pieces: list[list[list[float]]] = []
    current: list[list[float]] = []
    for a, b in zip(points, points[1:]):
        clipped = clip_segment(a, b, bounds)
        if clipped is None:
            if len(current) >= 2:
                pieces.append(current)
            current = []
            continue
        start, end = clipped
        if not current or current[-1] != start:
            if len(current) >= 2:
                pieces.append(current)
            current = [start]
        if current[-1] != end:
            current.append(end)
    if len(current) >= 2:
        pieces.append(current)
    return [point for piece in pieces for point in piece] if len(pieces) == 1 else pieces


def feature_lines(feature: dict) -> list[list[list[float]]]:
    geometry = feature.get("geometry") or {}
    kind = geometry.get("type")
    coords = geometry.get("coordinates") or []
    if kind == "LineString":
        return [coords]
    if kind == "MultiLineString":
        return coords
    return []


def feature_id(feature: dict) -> str:
    props = feature.get("properties") or {}
    raw = props.get("@id") or props.get("id") or feature.get("id")
    if raw is None:
        raise ValueError("OSM feature is missing its source ID")
    return str(raw)


def transform_feature(feature: dict, bounds=BOUNDS) -> dict | None:
    props = feature.get("properties") or {}
    tags = props.get("tags") if isinstance(props.get("tags"), dict) else {
        key: value for key, value in props.items() if key not in {"@id", "id"}
    }
    highway = tags.get("highway")
    waterway = tags.get("waterway")
    natural = tags.get("natural")
    if not (highway or waterway or natural == "coastline"):
        return None

    clipped_lines: list[list[list[float]]] = []
    for line in feature_lines(feature):
        pieces = clip_line(line, bounds)
        if pieces and isinstance(pieces[0][0], (int, float)):
            pieces = [pieces]
        clipped_lines.extend(pieces)
    if not clipped_lines:
        return None

    projected = [[project(point[0], point[1]) for point in line] for line in clipped_lines]
    if not projected:
        return None
    return {
        "type": "Feature",
        "id": feature_id(feature),
        "properties": {
            "osm_id": feature_id(feature),
            "highway": highway,
            "waterway": waterway,
            "natural": natural,
            "name": tags.get("name"),
            "ref": tags.get("ref"),
            "surface": tags.get("surface"),
            "lanes": tags.get("lanes"),
            "oneway": tags.get("oneway"),
            "bridge": tags.get("bridge"),
            "tunnel": tags.get("tunnel"),
            "source": "OpenStreetMap",
            "license": "ODbL-1.0",
        },
        "geometry": {"type": "MultiLineString", "coordinates": projected},
    }


def osmium_export_command(osmium: str, filtered: Path, sequence: Path) -> list[str]:
    """Export lines with stable source-derived OSM feature IDs."""
    return [
        osmium, "export", str(filtered), "-o", str(sequence), "--overwrite",
        "--add-unique-id=type_id", "--geometry-types=linestring",
    ]


def read_geojson_sequence(path: Path):
    with path.open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, 1):
            line = line.strip()
            if not line:
                continue
            if line.startswith("\x1e"):
                line = line[1:]
            try:
                yield json.loads(line)
            except json.JSONDecodeError as error:
                raise ValueError(f"Invalid GeoJSONSeq at line {line_number}: {error}") from error


def build(source: Path, output: Path, bounds=BOUNDS) -> int:
    osmium = shutil.which("osmium")
    if not osmium:
        raise RuntimeError("osmium-tool is required. Install osmium-tool and retry.")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="akwantuo-osm-") as temp:
        filtered = Path(temp) / "accra-network.osm.pbf"
        sequence = Path(temp) / "accra-network.geojsonseq"
        subprocess.run([
            osmium, "tags-filter", str(source), "-o", str(filtered), "--overwrite",
            "w/highway", "w/waterway", "w/natural=coastline",
        ], check=True)
        subprocess.run(osmium_export_command(osmium, filtered, sequence), check=True)
        features = []
        for feature in read_geojson_sequence(sequence):
            transformed = transform_feature(feature, bounds)
            if transformed:
                features.append(transformed)

    document = {
        "type": "FeatureCollection",
        "name": "AKWANTUO Greater Accra OSM network",
        "attribution": ATTRIBUTION,
        "copyright_url": COPYRIGHT_URL,
        "license": "ODbL-1.0",
        "projection": {
            "origin": [ORIGIN_LAT, ORIGIN_LON],
            "origin_world": [ORIGIN_X, ORIGIN_Z],
            "world_scale": WORLD_SCALE,
            "axes": {"east": "+X", "north": "+Z"},
        },
        "bounds_wgs84": list(bounds),
        "features": features,
    }
    output.write_text(json.dumps(document, separators=(",", ":")) + "\n", encoding="utf-8")
    return len(features)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Geofabrik Ghana .osm.pbf extract")
    parser.add_argument("--output", type=Path, default=Path("apps/game/public/data/accra-osm-network.geojson"))
    args = parser.parse_args()
    count = build(args.source, args.output)
    print(f"Wrote {count} clipped OSM road/water features to {args.output}")
    print(f"Attribution required: {ATTRIBUTION} — {COPYRIGHT_URL}")


if __name__ == "__main__":
    main()
