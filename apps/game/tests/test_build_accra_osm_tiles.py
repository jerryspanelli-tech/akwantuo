import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "scripts" / "build-accra-osm-tiles.py"
SPEC = importlib.util.spec_from_file_location("build_accra_osm_tiles", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class AccraOsmTileTests(unittest.TestCase):
    def test_roads_are_split_and_assigned_to_their_midpoint_chunk(self):
        document = {
            "attribution": "© OpenStreetMap contributors",
            "copyright_url": "https://www.openstreetmap.org/copyright",
            "license": "ODbL-1.0",
            "features": [{
                "id": "w1", "properties": {"osm_id": "w1", "highway": "primary", "lanes": "2"},
                "geometry": {"type": "MultiLineString", "coordinates": [[[500, 10], [800, 10]]]},
            }],
        }
        with tempfile.TemporaryDirectory() as directory:
            result = MODULE.build_tiles(document, Path(directory), chunk_size=600, max_segment_length=90)
            files = sorted(Path(directory).glob("*.json"))
            self.assertEqual(result["tile_count"], 2)
            self.assertEqual(len(files), 2)
            tiles = [json.loads(path.read_text()) for path in files]
            segments = [segment for tile in tiles for road in tile["roads"] for segment in road["segments"]]
            self.assertEqual(len(segments), 3)
            self.assertTrue(all(((s[0] + s[2]) / 2) // 600 == tile["tile"][0]
                                for tile in tiles for road in tile["roads"] for s in road["segments"]))
            self.assertTrue(all(road["width"] >= 18 for tile in tiles for road in tile["roads"]))

    def test_disconnected_lines_remain_separate_segments(self):
        document = {"features": [{
            "id": "w2", "properties": {"osm_id": "w2", "highway": "residential"},
            "geometry": {"type": "MultiLineString", "coordinates": [
                [[10, 10], [20, 10]], [[300, 300], [310, 300]]
            ]},
        }]}
        with tempfile.TemporaryDirectory() as directory:
            MODULE.build_tiles(document, Path(directory))
            tile = json.loads(next(Path(directory).glob("*.json")).read_text())
            self.assertEqual(len(tile["roads"]), 1)
            self.assertEqual(len(tile["roads"][0]["segments"]), 2)

    def test_non_drivable_footpaths_are_not_loaded_as_vehicle_roads(self):
        document = {"features": [{
            "id": "w3", "properties": {"osm_id": "w3", "highway": "footway"},
            "geometry": {"type": "MultiLineString", "coordinates": [[[10, 10], [20, 10]]]},
        }]}
        with tempfile.TemporaryDirectory() as directory:
            result = MODULE.build_tiles(document, Path(directory))
            self.assertEqual(result["tile_count"], 0)
            self.assertEqual(list(Path(directory).glob("*.json")), [])

    def test_motorway_and_local_road_widths_are_distinct(self):
        self.assertGreater(MODULE.road_width("motorway"), MODULE.road_width("residential"))
        self.assertEqual(MODULE.road_width("residential"), 8.0)



    def test_duplicate_service_segment_is_removed_when_it_overlays_a_residential_road(self):
        segments = [
            {"id": "w-residential", "highway": "residential", "segment": [0, 0, 40, 0]},
            {"id": "w-service", "highway": "service", "segment": [40, 0, 0, 0]},
        ]
        kept, removed = MODULE.deduplicate_tile_segments(segments)
        self.assertEqual(removed, 1)
        self.assertEqual([item["id"] for item in kept], ["w-residential"])

    def test_crossings_and_separated_carriageways_are_not_deduplicated(self):
        segments = [
            {"id": "w-horizontal", "highway": "primary", "segment": [0, 0, 40, 0]},
            {"id": "w-crossing", "highway": "secondary", "segment": [20, -20, 20, 20]},
            {"id": "w-parallel", "highway": "service", "segment": [0, 2.5, 40, 2.5]},
            {"id": "w-bridge", "highway": "primary", "bridge": "yes", "segment": [0, 0, 40, 0]},
        ]
        kept, removed = MODULE.deduplicate_tile_segments(segments)
        self.assertEqual(removed, 0)
        self.assertEqual(len(kept), 4)

if __name__ == "__main__":
    unittest.main()
