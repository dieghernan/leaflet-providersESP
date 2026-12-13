"""Check structured data on the built public landing page and map tools."""

import json
from pathlib import Path
import re
import unittest

SITE = Path(__file__).resolve().parents[1] / "docs/_site"


def schemas(path):
    html = path.read_text(encoding="utf-8")
    return [json.loads(raw) for raw in re.findall(
        r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S)]


def entities(path):
    return [entity for block in schemas(path) for entity in block.get("@graph", [block])]


class StructuredDataTests(unittest.TestCase):
    def test_datasets_and_access_services_are_distinct(self):
        creator_urls = {
            "dataset-ignbase": "https://www.ign.es/",
            "dataset-pnoa": "https://pnoa.ign.es/",
        }
        for route in ("visor", "preview"):
            with self.subTest(route=route):
                nodes = entities(SITE / route / "index.html")
                app, = [item for item in nodes if item["@type"] == "WebApplication"]
                ids = [item["@id"] for item in nodes if "@id" in item]
                self.assertEqual(len(set(ids)), len(ids))
                self.assertEqual(app["inLanguage"], "es-ES")
                self.assertEqual(
                    app["image"], "https://dieghernan.github.io/leaflet-providersESP/assets/social-preview.jpg",
                )
                datasets = {item["@id"]: item for item in nodes if item["@type"] == "Dataset"}
                self.assertEqual({item["@id"] for item in app["about"]}, set(datasets))
                self.assertEqual(len(datasets), 2)
                for dataset in datasets.values():
                    self.assertGreaterEqual(len(dataset["description"]), 50)
                    dataset_id = dataset["@id"].split("#")[-1]
                    self.assertEqual(dataset["creator"]["@type"], "Organization")
                    self.assertEqual(dataset["creator"]["url"], creator_urls[dataset_id])
                    self.assertEqual(dataset["publisher"]["@type"], "Organization")
                    self.assertEqual(dataset["publisher"]["name"], "Centro Nacional de Información Geográfica")
                    self.assertEqual(dataset["license"], "https://creativecommons.org/licenses/by/4.0/")
                    self.assertNotIn("distribution", dataset)
                for service in (item for item in nodes if item["@type"] == "Service"):
                    self.assertIn(service["serviceOutput"]["@id"], datasets)
                    self.assertEqual(service["provider"]["url"], "https://www.ign.es/")

    def test_retired_viewer_pages_redirect_to_the_viewer(self):
        targets = {"allproviders": "/leaflet-providersESP/visor/",
                   "wms": "/leaflet-providersESP/visor/?servicio=WMS",
                   "wmts": "/leaflet-providersESP/visor/?servicio=WMTS"}
        for route, target in targets.items():
            with self.subTest(route=route):
                html = (SITE / route / "index.html").read_text(encoding="utf-8")
                self.assertIn('<meta name="robots" content="noindex">', html)
                self.assertIn(f'<meta http-equiv="refresh" content="0; url={target}">', html)
                self.assertIn('<link rel="canonical" href="https://dieghernan.github.io/leaflet-providersESP/visor/">', html)

    def test_plugin_and_tools_have_distinct_linked_identities(self):
        code, = [item for item in schemas(SITE / "index.html")
                 if item.get("@type") == "SoftwareSourceCode"]
        self.assertEqual(code["codeRepository"], "https://github.com/dieghernan/leaflet-providersESP")
        self.assertEqual(code["programmingLanguage"], "JavaScript")
        self.assertEqual(code["license"], "https://opensource.org/licenses/MIT")
        ids = []
        for name in ("preview/index.html", "visor/index.html"):
            with self.subTest(page=name):
                app, = [item for item in schemas(SITE / name) if item.get("@type") == "WebApplication"]
                ids.append(app["@id"])
                self.assertEqual(app["isBasedOn"]["@id"], code["@id"])
                for key, value in app["isBasedOn"].items():
                    self.assertEqual(value, code[key])
                self.assertEqual(app["author"]["sameAs"], "https://orcid.org/0000-0001-8457-4658")
                self.assertGreater(len(app["description"]), 40)
        self.assertEqual(len(set(ids)), 2)

    def test_demos_do_not_advertise_the_full_dataset_catalog(self):
        for name in ("leafletproviders", "minimal", "overlays"):
            with self.subTest(demo=name):
                blocks = schemas(SITE / "demo" / name / "index.html")
                app, = [item for item in blocks if item.get("@type") == "WebApplication"]
                self.assertNotIn("about", app)
                self.assertEqual([item for item in blocks if "@graph" in item], [])


if __name__ == "__main__":
    unittest.main()
