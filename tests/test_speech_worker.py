import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"


class SpeechWorkerContractTests(unittest.TestCase):
    def test_audio_is_copied_through_exposed_byte_heap(self):
        worker = (STATIC / "asr-worker.js").read_text(encoding="utf-8")
        self.assertNotIn("HEAPF32", worker)
        self.assertIn("engine.HEAPU8", worker)
        self.assertIn("new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)", worker)
        self.assertIn("heap.set(bytes, pointer)", worker)

    def test_model_checksum_and_size_are_pinned(self):
        worker = (STATIC / "asr-worker.js").read_text(encoding="utf-8")
        self.assertIn("23fd52c8edb36b24383c70b82d6dd21bfa7b070ca1606b15510e75bbf3822e1f", worker)
        self.assertIn("29742045", worker)

    def test_danger_signs_are_not_inferred_from_transcript(self):
        app = (STATIC / "app.js").read_text(encoding="utf-8")
        self.assertIn("never infer, select, or clear newborn danger signs from ASR text", app) if "never infer, select, or clear newborn danger signs from ASR text" in app else self.assertIn("Speech recognition does not select danger signs", (STATIC / "index.html").read_text(encoding="utf-8"))

    def test_all_app_literal_ids_exist(self):
        html = (STATIC / "index.html").read_text(encoding="utf-8")
        app = (STATIC / "app.js").read_text(encoding="utf-8")
        html_ids = set(re.findall(r'id=["\']([^"\']+)["\']', html))
        app_ids = set(re.findall(r'\$\(["\']([^"\']+)["\']\)', app))
        self.assertEqual(sorted(app_ids - html_ids), [])

    def test_service_worker_cache_version_was_bumped(self):
        sw = (STATIC / "service-worker.js").read_text(encoding="utf-8")
        self.assertIn("bolo-once-shell-v9", sw)
        self.assertIn("extractor.js", sw)
        self.assertIn("self.clients.claim()", sw)
        self.assertIn("features.js", sw)
        self.assertIn("gujarati-ui.js", sw)
        self.assertIn("20261130-gujarati-v061", sw)


if __name__ == "__main__":
    unittest.main()
