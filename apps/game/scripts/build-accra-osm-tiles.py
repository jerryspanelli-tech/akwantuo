#!/usr/bin/env python3
"""Partition projected Accra OSM road centrelines into mobile-sized world chunks."""
from __future__ import annotations

import argparse
import json
import math
import shutil
from collections import defaultdict
from pathlib import Path

CHUNK_SIZE = 600.0
MAX_SEGMENT_LENGTH = 90.0
DRIVABLE_HIGHWAYS = {
    "motorway", "motorway_link", "trunk", "trunk_link", "primary",
    "primary_link", "secondary", "secondary_link", "tertiary",
    "tertiary_link", "unclassified", "residential", "living_street",
    "service", "services", "rest_area", "raceway", "road",
}


def road_width(highway: str, lanes: str | None = None) -> float:
    widths = {
        "motorway": 24.0, "motorway_link": 12.0, "trunk": 22.0,
        "trunk_link": 12.0, "primary": 18.0, "primary_link": 11.0,
        "secondary": 15.0, "secondary_link": 10.0, "tertiary": 12.0,
        "tertiary_link": 9.0, "unclassified": 10.0, "residential": 8.0,
        "living_street": 6.0, "service": 5.5, "services": 5.5,
        "rest_area": 7.0, "raceway": 12.0, "road": 8.0,
    }
    base = widths.get(highway, 8.0)
    try:
        lane_count = int(lanes) if lanes is not None else 0
    except (TypeError, ValueError):
        lane_count = 0
    if lane_count >= 2 and highway in {"primary", "secondary", "tertiary", "trunk"}:
        return min(28.0, max(base, lane_count * 3.4))
    return base


def split_segment(a: list[float], b: list[float], max_length: float = MAX_SEGMENT_LENGTH):
    length = math.dist(a[:2], b[:2])
    pieces = max(1, math.ceil(length / max_length))
    for index in range(pieces):
        t0, t1 = index / pieces, (index + 1) / pieces
        yield (
            [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0],
            [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1],
        )



HIGHWAY_PRIORITY = {
    "motorway": 18, "trunk": 17, "primary": 16, "secondary": 15,
    "tertiary": 14, "unclassified": 13, "residential": 12,
    "living_street": 11, "service": 10, "raceway": 9,
    "motorway_link": 8, "trunk_link": 8, "primary_link": 8,
    "secondary_link": 8, "tertiary_link": 8, "rest_area": 7,
    "services": 7, "road": 7,
}


def _segment_duplicate(first: dict, second: dict, lateral_tolerance: float = 1.5,
                       parallel_tolerance: float = 0.012) -> bool:
    if first["id"] == second["id"]:
        return False
    if bool(first.get("bridge")) != bool(second.get("bridge")):
        return False
    if bool(first.get("tunnel")) != bool(second.get("tunnel")):
        return False
    ax, az, bx, bz = first["segment"]
    cx, cz, dx, dz = second["segment"]
    first_length = math.hypot(bx - ax, bz - az)
    second_length = math.hypot(dx - cx, dz - cz)
    if min(first_length, second_length) < 18:
        return False
    ux, uz = (bx - ax) / first_length, (bz - az) / first_length
    cross = abs(ux * (dz - cz) / second_length - uz * (dx - cx) / second_length)
    if cross > parallel_tolerance:
        return False
    lateral = abs((cx - ax) * uz - (cz - az) * ux)
    if lateral > lateral_tolerance:
        return False
    second_start = (cx - ax) * ux + (cz - az) * uz
    second_end = (dx - ax) * ux + (dz - az) * uz
    overlap = min(first_length, max(second_start, second_end)) - max(0, min(second_start, second_end))
    return overlap >= max(18, min(first_length, second_length) * 0.8)


def deduplicate_tile_segments(segments: list[dict], cell_size: float = 50.0):
    """Remove near-identical same-level centrelines, preferring higher road classes."""
    ordered = sorted(
        segments,
        key=lambda item: (-HIGHWAY_PRIORITY.get(item["highway"], 0), item["id"]),
    )
    cells = defaultdict(list)
    kept = []
    removed = 0
    for segment in ordered:
        ax, az, bx, bz = segment["segment"]
        mid_x, mid_z = (ax + bx) / 2, (az + bz) / 2
        cell_x, cell_z = math.floor(mid_x / cell_size), math.floor(mid_z / cell_size)
        duplicate = False
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for existing in cells.get((cell_x + dx, cell_z + dz), []):
                    if _segment_duplicate(existing, segment):
                        duplicate = True
                        break
                if duplicate:
                    break
            if duplicate:
                break
        if duplicate:
            removed += 1
            continue
        kept.append(segment)
        cells[(cell_x, cell_z)].append(segment)
    return kept, removed

def build_tiles(document: dict, output_dir: Path, chunk_size: float = CHUNK_SIZE,
                max_segment_length: float = MAX_SEGMENT_LENGTH) -> dict:
    """Write one JSON tile per 600m chunk; every segment has one midpoint owner."""
    segments_by_tile = defaultdict(list)
    for feature in document.get("features", []):
        props = feature.get("properties") or {}
        highway = props.get("highway")
        if highway not in DRIVABLE_HIGHWAYS:
            continue
        osm_id = str(props.get("osm_id") or feature.get("id") or "")
        if not osm_id:
            raise ValueError("Drivable OSM feature is missing its source ID")
        width = road_width(highway, props.get("lanes"))
        for line in (feature.get("geometry") or {}).get("coordinates", []):
            for a, b in zip(line, line[1:]):
                for start, end in split_segment(a, b, max_segment_length):
                    mid_x = (start[0] + end[0]) / 2
                    mid_z = (start[1] + end[1]) / 2
                    tile_x = math.floor(mid_x / chunk_size)
                    tile_z = math.floor(mid_z / chunk_size)
                    tile_key = f"{tile_x}_{tile_z}"
                    segments_by_tile[tile_key].append({
                        "id": osm_id, "name": props.get("name"),
                        "highway": highway, "width": width,
                        "oneway": props.get("oneway"),
                        "bridge": props.get("bridge"),
                        "tunnel": props.get("tunnel"),
                        "lanes": props.get("lanes"),
                        "segment": [
                            round(start[0], 2), round(start[1], 2),
                            round(end[0], 2), round(end[1], 2),
                        ],
                    })

    buckets = {}
    feature_count = 0
    segment_count = 0
    duplicate_segments_removed = 0
    for tile_key, tile_segments in segments_by_tile.items():
        kept_segments, removed = deduplicate_tile_segments(tile_segments)
        duplicate_segments_removed += removed
        roads_by_id = {}
        for item in kept_segments:
            road = roads_by_id.get(item["id"])
            if road is None:
                road = {
                    "id": item["id"], "name": item["name"],
                    "highway": item["highway"], "width": item["width"],
                    "oneway": item["oneway"], "bridge": item["bridge"],
                    "tunnel": item["tunnel"], "lanes": item["lanes"],
                    "segments": [],
                }
                roads_by_id[item["id"]] = road
                feature_count += 1
            road["segments"].append(item["segment"])
            segment_count += 1
        buckets[tile_key] = roads_by_id

    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    for tile_key, roads_by_id in buckets.items():
        tile_x, tile_z = (int(value) for value in tile_key.split("_"))
        tile = {
            "tile": [tile_x, tile_z], "chunk_size": chunk_size,
            "attribution": document.get("attribution", "© OpenStreetMap contributors"),
            "copyright_url": document.get("copyright_url", "https://www.openstreetmap.org/copyright"),
            "license": document.get("license", "ODbL-1.0"),
            "roads": list(roads_by_id.values()),
        }
        (output_dir / f"{tile_key}.json").write_text(
            json.dumps(tile, separators=(",", ":")) + "\n", encoding="utf-8"
        )
    return {
        "tile_count": len(buckets), "road_feature_tile_count": feature_count,
        "segment_count": segment_count, "duplicate_segments_removed": duplicate_segments_removed, "chunk_size": chunk_size,
        "max_segment_length": max_segment_length,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Imported projected GeoJSON")
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    result = build_tiles(json.loads(args.source.read_text(encoding="utf-8")), args.output_dir)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
