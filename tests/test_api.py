import os
import tempfile
import unittest
from pathlib import Path

DB_FILE = Path(tempfile.gettempdir()) / "bolo_once_test.sqlite3"
os.environ["BOLO_DB_PATH"] = str(DB_FILE)

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app, initialise_database  # noqa: E402


class BoloOnceApiTests(unittest.TestCase):
    def setUp(self):
        if DB_FILE.exists():
            DB_FILE.unlink()
        initialise_database()
        self.client = TestClient(app)

    def valid_record(self):
        return {
            "beneficiary_id": "BO-DEMO-2048",
            "child_name": "Kavya Patel",
            "mother_name": "Meera Patel",
            "visit_date": "2026-11-28",
            "visit_label": "Newborn home visit · Day 14",
            "transcript": "Synthetic demo transcript for a completed newborn home visit.",
            "child_age_reported": "14 days",
            "temperature_f": 98.6,
            "weight_g": 2700,
            "child_available": "yes",
            "exclusively_breastfed": "yes",
            "feeding_every_two_hours": "yes",
            "feeding_at_night": "yes",
            "urine_6_to_8_times": "yes",
            "weight_gain_reported": "yes",
            "danger_status": "none",
            "danger_signs": [],
            "counselling": ["Exclusive breastfeeding", "Hand washing"],
            "referral_note": "",
            "client_record_id": "BOLO-CLIENT-TEST",
            "worker_confirmed": True,
            "language": "gu-IN",
            "synthetic_demo_data": True,
        }

    def test_main_screen_is_served(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("Bolo-Once", response.text)
        self.assertIn("મુલાકાતનો દિવસ", response.text)
        self.assertIn("speech-debug", response.text)
        self.assertIn("data-visit-day=\"3\"", response.text)
        self.assertIn("data-visit-day=\"42\"", response.text)
        self.assertIn("features.js", response.text)
        self.assertIn("gujarati-ui.js", response.text)

    def test_worker_interface_is_gujarati_first_and_cache_is_bumped(self):
        page = self.client.get("/")
        self.assertIn('<html lang="gu">', page.text)
        self.assertIn("20261130-gujarati-v061", page.text)
        locale = self.client.get("/static/gujarati-ui.js")
        self.assertEqual(locale.status_code, 200)
        self.assertIn("મુલાકાતની તારીખ", locale.text)
        service_worker = self.client.get("/static/service-worker.js")
        self.assertEqual(service_worker.status_code, 200)
        self.assertIn("bolo-once-shell-v9", service_worker.text)
        self.assertIn("/static/gujarati-ui.js", service_worker.text)
        manifest = self.client.get("/static/manifest.json")
        self.assertIn("ગુજરાતી અવાજ", manifest.text)

    def test_redesigned_static_assets_are_served(self):
        for asset in ("styles.css", "app.js", "features.js", "extractor.js", "service-worker.js", "capture-worklet.js", "gujarati-ui.js"):
            response = self.client.get(f"/static/{asset}")
            self.assertEqual(response.status_code, 200, asset)

    def test_static_voice_worker_is_served(self):
        response = self.client.get("/static/asr-worker.js")
        self.assertEqual(response.status_code, 200)
        self.assertIn("shruti-gujarati.cact", response.text)

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertEqual(response.json()["version"], "0.6.1")

    def test_unconfirmed_record_is_rejected(self):
        record = self.valid_record()
        record["worker_confirmed"] = False
        response = self.client.post("/api/visits", json=record)
        self.assertEqual(response.status_code, 400)

    def test_unassessed_danger_status_is_rejected(self):
        record = self.valid_record()
        record["danger_status"] = "not_assessed"
        response = self.client.post("/api/visits", json=record)
        self.assertEqual(response.status_code, 400)

    def test_confirmed_record_can_be_saved_and_retrieved(self):
        response = self.client.post("/api/visits", json=self.valid_record())
        self.assertEqual(response.status_code, 201)
        visit_id = response.json()["id"]
        retrieved = self.client.get(f"/api/visits/{visit_id}")
        self.assertEqual(retrieved.status_code, 200)
        self.assertEqual(retrieved.json()["record"]["beneficiary_id"], "BO-DEMO-2048")
        self.assertEqual(retrieved.json()["record"]["child_age_reported"], "14 days")
        self.assertFalse(retrieved.json()["requires_human_review"])

    def test_client_record_id_makes_retry_idempotent(self):
        first = self.client.post("/api/visits", json=self.valid_record())
        second = self.client.post("/api/visits", json=self.valid_record())
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertEqual(first.json()["id"], second.json()["id"])

    def test_reported_danger_sign_flags_human_review(self):
        record = self.valid_record()
        record["danger_status"] = "observed"
        record["danger_signs"] = ["Not able to feed"]
        response = self.client.post("/api/visits", json=record)
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()["requires_human_review"])

    def test_workspace_collection_upsert_list_and_delete(self):
        item = {"id": "SYNTH-HH-TEST", "mother_name": "Demo caregiver", "child_name": "Demo child", "synthetic": True}
        saved = self.client.post("/api/workspace/households", json=item)
        self.assertEqual(saved.status_code, 200)
        listed = self.client.get("/api/workspace/households")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.json()[0]["id"], "SYNTH-HH-TEST")
        deleted = self.client.delete("/api/workspace/households/SYNTH-HH-TEST")
        self.assertTrue(deleted.json()["deleted"])

    def test_workspace_rejects_unknown_collection(self):
        self.assertEqual(self.client.get("/api/workspace/secrets").status_code, 404)


if __name__ == "__main__":
    unittest.main()
