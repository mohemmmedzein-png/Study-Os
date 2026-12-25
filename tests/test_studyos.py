"""Regression tests for the local StudyOS API."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pypdf import PdfWriter
import io
import studyos


class StudyOSTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_db = studyos.DB
        studyos.DB = Path(self.tmp.name) / "test.db"
        self.env = patch.dict(os.environ, {"STUDYOS_AI_URL": "", "STUDYOS_AI_MODEL": ""})
        self.env.start()
        self.client = TestClient(studyos.app)
        self.client.__enter__()
        self.sid = self.client.post("/api/subjects", json={"name": "Polity"}).json()["id"]

    def tearDown(self):
        self.client.__exit__(None, None, None)
        self.env.stop()
        studyos.DB = self.old_db
        self.tmp.cleanup()

    def source(self):
        return self.client.post(f"/api/subjects/{self.sid}/sources", json={
            "title": "Constitution",
            "content": "A constitution establishes the framework for government institutions. Constitutional limitations protect fundamental rights and restrict arbitrary executive power. Legislatures exercise lawmaking authority."
        }).json()["id"]

    def test_workflow(self):
        source = self.source()
        result = self.client.get(f"/api/sources/{source}")
        self.assertIn("constitution", result.json()["content"])
        self.assertFalse(self.client.get("/api/status").json()["ai"])
        draft = self.client.post(f"/api/subjects/{self.sid}/notes/generate", json={"mode":"master"}).json()
        self.assertEqual(draft["mode"], "extractive")
        self.assertIn(f"[S{source}]", draft["content"])
        self.assertEqual(self.client.put(f"/api/subjects/{self.sid}/notes", json={"content": draft["content"]}).status_code, 200)
        self.assertEqual(self.client.get(f"/api/subjects/{self.sid}").json()["notes"], draft["content"])
        answer = self.client.post(f"/api/subjects/{self.sid}/ask", json={"question":"fundamental rights"}).json()
        self.assertEqual(answer["citations"][0]["id"], source)
        self.assertEqual(answer["mode"], "search")
        generated = self.client.post(f"/api/subjects/{self.sid}/cards/generate").json()
        self.assertGreater(generated["created"], 0)
        cards = self.client.get("/api/review").json()
        card_id = cards[0]["id"]
        self.assertEqual(self.client.post(f"/api/cards/{card_id}/review", json={"rating":3}).status_code, 200)
        self.assertNotIn(card_id, [c["id"] for c in self.client.get("/api/review").json()])
        self.assertEqual(self.client.get("/api/dashboard").json()["stats"]["reviews"], 1)
        self.assertEqual(self.client.post(f"/api/cards/{card_id}/review", json={"rating":3}).status_code, 409)

    def test_upload_and_delete(self):
        got = self.client.post(f"/api/subjects/{self.sid}/upload?filename=lecture.txt", content=b"Readable source material is preserved after upload.")
        self.assertEqual(got.status_code, 201)
        self.assertEqual(self.client.get("/api/dashboard").json()["stats"]["sources"], 1)
        self.assertEqual(self.client.delete(f"/api/subjects/{self.sid}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/sources/{got.json()['id']}").status_code, 404)

    def test_pdf_with_text(self):
        # Create a minimal text-bearing PDF using pypdf (no extra dependency).
        from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
        writer = PdfWriter()
        page = writer.add_blank_page(width=400, height=400)
        font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                                 NameObject("/Subtype"): NameObject("/Type1"),
                                 NameObject("/BaseFont"): NameObject("/Helvetica")})
        page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})})
        stream = DecodedStreamObject()
        stream.set_data(b"BT /F1 12 Tf 20 350 Td (A constitution defines public authority.) Tj ET")
        page[NameObject("/Contents")] = writer._add_object(stream)
        out = io.BytesIO()
        writer.write(out)
        got = self.client.post(f"/api/subjects/{self.sid}/upload?filename=chapter.pdf", content=out.getvalue())
        self.assertEqual(got.status_code, 201, got.text)
        self.assertIn("[Page 1]", self.client.get(f"/api/sources/{got.json()['id']}").json()["content"])

    def test_sample_is_idempotent_and_preserves_edits(self):
        sample = self.client.post("/api/sample").json()
        self.assertTrue(sample["created"])
        sid = sample["id"]
        detail = self.client.get(f"/api/subjects/{sid}").json()
        self.assertEqual(len(detail["sources"]), 3)
        self.assertEqual(len(detail["cards"]), 3)
        self.client.put(f"/api/subjects/{sid}/notes", json={"content":"My own edit"})
        again = self.client.post("/api/sample").json()
        self.assertFalse(again["created"])
        self.assertEqual(again["id"], sid)
        self.assertEqual(self.client.get(f"/api/subjects/{sid}").json()["notes"], "My own edit")
        self.assertEqual(self.client.get("/api/dashboard").json()["stats"]["subjects"], 2)

    def test_retrieval_ranks_distinctive_terms(self):
        sources = [
            {"id": 1, "title": "General", "content": "Study methods are helpful when learning new information and revising notes."},
            {"id": 2, "title": "Specific", "content": "Retrieval practice strengthens recall and helps a learner identify gaps in knowledge."},
            {"id": 3, "title": "General 2", "content": "A study notebook helps organise information into manageable subject areas."},
        ]
        self.assertEqual(studyos.relevant(sources, "retrieval practice")[0][0], 2)
        self.assertEqual(studyos.relevant(sources, "unrelatedkeyword"), [])
        self.assertTrue(studyos.relevant(sources, ""))

    def test_static_frontend(self):
        for route in ["/", "/static/app.js", "/static/styles.css"]:
            result = self.client.get(route)
            self.assertEqual(result.status_code, 200)
            self.assertIn("default-src 'self'", result.headers["content-security-policy"])
        self.assertIn("StudyOS", self.client.get("/").text)

    def test_validation_and_security(self):
        self.assertEqual(self.client.post("/api/subjects", json={"name":"Polity"}).status_code, 409)
        self.assertEqual(self.client.post("/api/subjects", json={"name":" "}).status_code, 400)
        self.assertEqual(self.client.post("/api/subjects", json={"name":"Blocked"}, headers={"Origin":"https://other.example"}).status_code, 403)
        self.assertEqual(self.client.get("/api/dashboard", headers={"Host":"other.example"}).status_code, 403)
        self.assertEqual(self.client.post(f"/api/subjects/{self.sid}/notes/generate", json={"mode":"master"}).status_code, 400)
        self.assertEqual(self.client.post(f"/api/subjects/{self.sid}/upload?filename=bad.pdf", content=b"not pdf").status_code, 400)
        self.assertEqual(self.client.post(f"/api/subjects/{self.sid}/upload?filename=bad.exe", content=b"x").status_code, 400)

    def test_ai_integration_mocked(self):
        self.source()
        with patch.dict(os.environ, {"STUDYOS_AI_URL":"http://localhost:11434/v1", "STUDYOS_AI_MODEL":"test"}), patch.object(studyos, "ai", return_value="Mock source-based answer") as model:
            self.assertTrue(self.client.get("/api/status").json()["ai"])
            answer = self.client.post(f"/api/subjects/{self.sid}/ask", json={"question":"rights"}).json()
            self.assertEqual(answer["mode"], "ai")
            self.assertEqual(answer["answer"], "Mock source-based answer")
            model.assert_called_once()


if __name__ == "__main__":
    unittest.main()
