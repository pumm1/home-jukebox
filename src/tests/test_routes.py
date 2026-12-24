import importlib
import json
import os
import tempfile
import unittest

from fastapi.routing import APIRoute

PUBLIC_PATHS = {
    "/token",
    "/network-host",
    "/search-tracks",
    "/artists",
    "/albums",
    "/albums/{release_id}/image",
    "/track-by-id/{track_id}",
    "/album/{album_id}",
    "/album/{album_id}/tracks",
    "/stream/track/{track_id}",
    "/stream/{path:path}",
}


class RouteProtectionTest(unittest.TestCase):
    def setUp(self):
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(temp_dir.name)

        # main reads its config and creates the database when it is imported
        with open("config.json", "w") as config:
            json.dump({"db_name": "test.db", "sources": [], "internal_pw": "test"}, config)
        self.main = importlib.import_module("main")

    def test_routes_need_admin_unless_listed_as_public(self):
        unprotected = {
            route.path
            for route in self.main.app.routes
            if isinstance(route, APIRoute)
            and self.main.require_admin not in [dependency.dependency for dependency in route.dependencies]
        }

        self.assertEqual(unprotected, PUBLIC_PATHS)


if __name__ == "__main__":
    unittest.main()
