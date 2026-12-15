import importlib.util
import unittest
from pathlib import Path

SCRIPT = Path(__file__).parents[1] / "scripts" / "import-accra-osm.py"
SPEC = importlib.util.spec_from_file_location("import_accra_osm", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class AccraOsmImportTests(unittest.TestCase):
    def test_airport_origin_keeps_existing_world_anchor(self):
        self.assertEqual(MODULE.project(-0.16829, 5.60392), [1700.0, 950.0])

    def test_east_and_north_project_positive(self):
        airport = MODULE.project(-0.16829, 5.60392)
        east_north = MODULE.project(-0.16, 5.61)
        self.assertGreater(east_north[0], airport[0])
        self.assertGreater(east_north[1], airport[1])

    def test_segment_clips_to_accra_bounds(self):
        clipped = MODULE.clip_segment([-0.5, 5.6], [0.2, 5.6], MODULE.BOUNDS)
        self.assertIsNotNone(clipped)
        self.assertAlmostEqual(clipped[0][0], MODULE.BOUNDS[0])
        self.assertAlmostEqual(clipped[1][0], MODULE.BOUNDS[2])

    def test_unrelated_feature_is_ignored(self):
        feature = {
            "type": "Feature",
            "id": "way/123",
            "properties": {"@id": "way/123", "tags": {"building": "yes"}},
            "geometry": {"type": "LineString", "coordinates": [[-0.2, 5.6], [-0.19, 5.61]]},
        }
        self.assertIsNone(MODULE.transform_feature(feature))

    def test_clipped_line_keeps_disconnected_inside_pieces_separate(self):
        line = [[-0.2, 5.6], [-0.5, 5.6], [-0.2, 5.61]]
        pieces = MODULE.clip_line(line)
        self.assertEqual(len(pieces), 2)
        self.assertEqual(pieces[0][-1][0], MODULE.BOUNDS[0])
        self.assertEqual(pieces[1][0][0], MODULE.BOUNDS[0])

    def test_multiline_feature_does_not_join_disconnected_parts(self):
        feature = {
            "type": "Feature",
            "id": "way/789",
            "properties": {"@id": "way/789", "tags": {"highway": "secondary"}},
            "geometry": {
                "type": "MultiLineString",
                "coordinates": [
                    [[-0.2, 5.6], [-0.5, 5.6], [-0.2, 5.61]],
                    [[-0.1, 5.6], [-0.09, 5.61]],
                ],
            },
        }
        result = MODULE.transform_feature(feature)
        self.assertEqual(result["geometry"]["type"], "MultiLineString")
        self.assertEqual(len(result["geometry"]["coordinates"]), 3)

    def test_osmium_export_requests_stable_source_derived_feature_ids(self):
        command = MODULE.osmium_export_command("osmium", Path("filtered.osm.pbf"), Path("roads.geojsonseq"))
        self.assertIn("--add-unique-id=type_id", command)
        self.assertIn("--geometry-types=linestring", command)

    def test_road_retains_osm_identity_and_tags(self):
        feature = {
            "type": "Feature",
            "id": "way/456",
            "properties": {"@id": "way/456", "tags": {"highway": "primary", "name": "Example Road"}},
            "geometry": {"type": "LineString", "coordinates": [[-0.2, 5.6], [-0.19, 5.61]]},
        }
        result = MODULE.transform_feature(feature)
        self.assertEqual(result["properties"]["osm_id"], "way/456")
        self.assertEqual(result["properties"]["highway"], "primary")
        self.assertEqual(result["properties"]["name"], "Example Road")
        self.assertEqual(result["properties"]["license"], "ODbL-1.0")


if __name__ == "__main__":
    unittest.main()
