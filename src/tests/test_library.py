import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import file_manager
from audio_dao import AudioDB
from file_helper import find_file_in_dirs


class LibraryTestCase(unittest.TestCase):
    def setUp(self):
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        self.root = Path(temp_dir.name).resolve()
        self.source = self.root / "source"
        self.album_dir = self.source / "Music" / "Artist" / "Album"
        self.album_dir.mkdir(parents=True)

        self.db = AudioDB(str(self.root / "test.db"))
        self.db.init_db()

    def scan(self):
        file_manager.scan_files(self.db, [str(self.source)])

    def track_titles(self):
        return sorted(track["title"] for track in file_manager.search_tracks(self.db, ""))

    def only_artist(self):
        return file_manager.search_artists(self.db, "", None)[0]

    def only_album(self):
        return self.db.search_albums("")[0]


class ScanTest(LibraryTestCase):
    def test_adds_album_tracks_and_singles_once(self):
        (self.album_dir / "Song.mp3").touch()
        (self.album_dir.parent / "Single.mp3").touch()

        self.scan()
        self.scan()

        self.assertEqual(self.track_titles(), ["Single", "Song"])

    def test_adds_loose_files_without_artist(self):
        (self.source / "Music" / "Artist-Loose.mp3").touch()
        (self.album_dir / "Song.mp3").touch()

        self.scan()
        self.scan()

        tracks = [(track["title"], track["artist_name"]) for track in file_manager.search_tracks(self.db, "")]
        self.assertCountEqual(tracks, [("Artist-Loose", None), ("Song", "Artist")])

    def test_removes_deleted_loose_file(self):
        song = self.source / "Music" / "Artist-Song.mp3"
        song.touch()
        self.scan()

        song.unlink()
        self.scan()

        self.assertEqual(self.track_titles(), [])

    def test_ignores_files_that_are_not_audio(self):
        for name in ("Song.MP3", ".DS_Store", "._Song.mp3", "cover.jpg"):
            (self.album_dir / name).touch()

        self.scan()

        self.assertEqual(self.track_titles(), ["Song"])

    def test_replaces_renamed_track(self):
        song = self.album_dir / "Old.mp3"
        song.touch()
        self.scan()

        song.rename(self.album_dir / "New.mp3")
        self.scan()

        self.assertEqual(self.track_titles(), ["New"])

    def test_removes_album_and_artist_left_empty(self):
        song = self.album_dir / "Song.mp3"
        song.touch()
        self.scan()

        song.unlink()
        self.scan()

        self.assertEqual(self.db.search_albums(""), [])
        self.assertEqual(file_manager.search_artists(self.db, "", None), [])

    def test_keeps_empty_album_with_release_id(self):
        song = self.album_dir / "Song.mp3"
        song.touch()
        self.scan()
        self.db.set_album_release_id(self.only_album()["id"], "release", "{}", None, None)

        song.unlink()
        self.scan()

        self.assertEqual(self.only_album()["mb_release_id"], "release")

    def test_keeps_tracks_when_source_is_unavailable(self):
        (self.album_dir / "Song.mp3").touch()
        self.scan()

        self.source.rename(self.root / "unplugged")
        self.scan()

        self.assertEqual(self.track_titles(), ["Song"])

    def test_handles_source_written_with_forward_slashes(self):
        for name in ("Deleted.mp3", "Kept.mp3"):
            (self.album_dir / name).touch()
        sources = [self.source.as_posix()]
        file_manager.scan_files(self.db, sources)

        (self.album_dir / "Deleted.mp3").unlink()
        file_manager.scan_files(self.db, sources)

        self.assertEqual(self.track_titles(), ["Kept"])

    def test_removes_tracks_of_source_no_longer_configured(self):
        other_source = self.root / "source2"
        other_music = other_source / "Music"
        other_music.mkdir(parents=True)
        (other_music / "Other.mp3").touch()
        song = self.album_dir / "Song.mp3"
        song.touch()
        file_manager.scan_files(self.db, [str(self.source), str(other_source)])

        file_manager.scan_files(self.db, [str(other_source)])

        self.assertEqual(self.track_titles(), ["Other"])
        self.assertTrue(song.exists())

    def test_keeps_edited_title(self):
        (self.album_dir / "Song.mp3").touch()
        self.scan()
        track_id = file_manager.search_tracks(self.db, "")[0]["id"]

        self.assertTrue(self.db.update_track_title(track_id, "Edited"))
        self.scan()

        self.assertEqual(self.track_titles(), ["Edited"])

    def test_reports_editing_unknown_track(self):
        self.assertFalse(self.db.update_track_title(1, "Edited"))


class MetadataTest(LibraryTestCase):
    def setUp(self):
        super().setUp()
        (self.album_dir / "Song.mp3").touch()
        self.scan()

    def test_failed_fetch_leaves_artist_unchanged(self):
        with patch.object(file_manager, "get_artist_info_by_mbid", side_effect=ConnectionError):
            with self.assertRaises(ConnectionError):
                file_manager.update_artist(self.db, self.only_artist()["id"], "mbid")

        self.assertIsNone(self.only_artist()["mbid"])

    def test_saving_artist_again_replaces_details(self):
        artist_id = self.only_artist()["id"]
        for country in ("FI", "SE"):
            with patch.object(file_manager, "get_artist_info_by_mbid", return_value={"country": country}):
                file_manager.update_artist(self.db, artist_id, "mbid")

        self.assertEqual(self.only_artist()["country"], "SE")
        self.assertEqual(len(self.only_artist()["albums"]), 1)

    def test_saves_album_without_cover(self):
        album_id = self.only_album()["id"]
        for _ in range(2):
            with patch.object(file_manager, "get_release", return_value=({}, None, None)):
                file_manager.set_album_release_id_and_fetch_data(self.db, album_id, "release")

        self.assertEqual(self.only_album()["mb_release_id"], "release")
        self.assertIsNone(self.db.album_img_by_release_id("release")["data"])


class QueueTest(LibraryTestCase):
    def setUp(self):
        super().setUp()
        for name in ("First.mp3", "Second.mp3"):
            (self.album_dir / name).touch()
        self.scan()
        self.track_ids = {track["title"]: track["id"] for track in file_manager.search_tracks(self.db, "")}

    def queue_titles(self):
        return [item["track"]["title"] for item in file_manager.list_queue(self.db)]

    def test_keeps_adding_order_and_allows_duplicates(self):
        for title in ("Second", "First", "Second"):
            self.db.add_to_queue(self.track_ids[title])

        self.assertEqual(self.queue_titles(), ["Second", "First", "Second"])

    def test_positions_keep_growing_after_clearing(self):
        self.db.add_to_queue(self.track_ids["First"])
        old_position = file_manager.list_queue(self.db)[0]["position"]

        self.db.clear_queue()
        self.db.add_to_queue(self.track_ids["First"])

        self.assertGreater(file_manager.list_queue(self.db)[0]["position"], old_position)

    def test_removes_only_the_given_item(self):
        for _ in range(2):
            self.db.add_to_queue(self.track_ids["First"])
        first, second = file_manager.list_queue(self.db)

        self.db.remove_from_queue(first["id"])

        self.assertEqual(file_manager.list_queue(self.db), [second])

    def test_scan_drops_deleted_track_from_queue(self):
        for title in ("First", "Second"):
            self.db.add_to_queue(self.track_ids[title])

        (self.album_dir / "First.mp3").unlink()
        self.scan()

        self.assertEqual(self.queue_titles(), ["Second"])


class FindFileInDirsTest(LibraryTestCase):
    def test_only_finds_files_inside_allowed_dirs(self):
        song = self.album_dir / "Song.mp3"
        song.touch()
        secret = self.root / "secret.txt"
        secret.touch()
        allowed = [str(self.source)]

        self.assertEqual(find_file_in_dirs(allowed, "Music/Artist/Album/Song.mp3"), song)
        self.assertEqual(find_file_in_dirs(allowed, str(song)), song)
        for path in ("../secret.txt", str(secret), "Music"):
            with self.subTest(path=path):
                self.assertIsNone(find_file_in_dirs(allowed, path))

    def test_ignores_links_to_files_outside_allowed_dirs(self):
        secret = self.root / "secret.txt"
        secret.touch()
        try:
            os.symlink(secret, self.album_dir / "link.mp3")
        except OSError:
            self.skipTest("Creating symlinks on Windows requires Developer Mode or admin rights")

        self.assertIsNone(find_file_in_dirs([str(self.source)], "Music/Artist/Album/link.mp3"))


if __name__ == "__main__":
    unittest.main()
