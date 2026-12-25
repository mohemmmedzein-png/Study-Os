# StudyOS

[![CI](https://github.com/mohemmmedzein-png/Study-Os/actions/workflows/ci.yml/badge.svg)](https://github.com/mohemmmedzein-png/Study-Os/actions/workflows/ci.yml)

**A local-first learning workspace for serious independent study.**

Maintainer: Mohammed Zein

StudyOS turns your own textbooks, lecture transcripts and notes into a searchable subject library, editable notebooks and active-recall flashcards. It works without a cloud account or AI key. Configure an OpenAI-compatible endpoint if you want synthesized notes and a source-grounded AI tutor.

> **Status:** v0.2.0 — working MVP with a standalone browser demo. This is a single-user application designed for your own computer, not a hosted multi-user service.

## Application preview

![StudyOS dashboard with sample study materials](docs/screenshots/dashboard.png)

Screenshots captured by the actual Chromium smoke tests: [browser-only demo screenshot](docs/screenshots/demo.png) · [successful test run](https://github.com/mohemmmedzein-png/Study-Os/actions/runs/51789335266). All shown statistics are synthetic sample workspace data from the test, not usage metrics.

## Try it without installation

**[Open the live StudyOS demo](https://mohemmmedzein-png.github.io/Study-Os/)** — no download, account or API key required. This uses the browser-only sample workspace.

Download [the standalone demo](docs/index.html) using GitHub's **Download raw file** button, then open it in a modern browser. It starts with original sample learning materials, notes and cards. Try the notebook, evidence search and review queue; use **Reset demo** on the dashboard to restore the sample.

The demo uses the same UI with a browser-only storage adapter. It is deliberately sandboxed from the Python app: changes stay in browser storage (or memory if storage is unavailable). It makes no network requests and does not use an AI provider or extract PDFs. Do not use it for important notes unless you export them.

**Hosting the demo:** the repository's `docs/` directory is ready for GitHub Pages. Enable Pages in repository settings, choose **Deploy from a branch**, select `main` and `/docs`, then use the published URL provided by GitHub. The demo works as a static page and never needs a backend or secret.

## Features

- **Dashboard:** subject, source, flashcard and due-review counts; seven-day review activity.
- **Knowledge library:** create subjects, paste text or import text-based PDFs and UTF-8 TXT, MD, SRT and VTT files.
- **Notebook:** generate extractive master/revision drafts, edit them, save locally and export Markdown.
- **Tutor:** BM25-style keyword-ranked passages with source identifiers; optional generative AI answers with retrieved evidence.
- **Flashcards:** add manual question/answer cards or generate simple cloze cards from source text.
- **Spaced practice:** reveal answers, self-rate recall and schedule the next review using an interval/ease heuristic.
- **Privacy:** local SQLite storage; no cloud service, telemetry or key required in default mode.
- **Sample workspace:** start with learning-science material and practice the study workflow without uploading anything.
- **Responsive UI:** a browser-based workspace without a JavaScript build step.

## Quick start

### Requirements

- Python 3.11 or 3.12
- A modern browser
- Internet access to install dependencies once
- Optional: an already running OpenAI-compatible language model server

Download or clone the repository, then open a terminal in its root (the folder containing `studyos.py`).

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn studyos:app --host 127.0.0.1 --port 8000
```

Using the environment's Python directly avoids PowerShell activation-policy issues.

### macOS / Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn studyos:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000** in your browser. Keep the terminal open while using StudyOS. Press Ctrl+C in the terminal to stop the server.

If the port is occupied, substitute `8001` in both the command and browser URL. Do not use `--host 0.0.0.0` to expose StudyOS to the network.

## First study session

1. Create a subject, e.g. Indian Polity, or choose **Try sample workspace** on the empty dashboard. The sample can also be loaded from the library; it never replaces existing notes.
2. Under **Materials**, paste a lecture transcript or upload a text-based PDF.
3. Open **Notebook**, generate a draft, edit it and select **Save notes**.
4. Open **Tutor**, ask a question using relevant words from the material and inspect the retrieved excerpts.
5. Open **Flashcards**, create a card or generate cloze exercises.
6. Select **Review**, reveal the answer and honestly rate recall. Repeat when the cards become due.

In offline mode, generated notes are ranked extracts, not AI summaries. The tutor searches source passages rather than inventing an answer. Cloze cards should be reviewed for quality before use.

## Optional AI provider

StudyOS supports the OpenAI-compatible `POST /chat/completions` protocol. The default configuration makes no language-model requests.

Set environment variables **before** starting the server:

| Variable | Purpose |
| --- | --- |
| `STUDYOS_AI_URL` | Base API URL, including any required version path (without `/chat/completions`) |
| `STUDYOS_AI_MODEL` | Exact model identifier exposed by your server |
| `STUDYOS_AI_KEY` | Optional provider API key |
| `STUDYOS_DB` | Optional custom SQLite file path |

For example, for an already-running local compatible server exposing `http://localhost:11434/v1`, replace `YOUR_INSTALLED_MODEL` with its actual model identifier.

**Windows PowerShell**

```powershell
$env:STUDYOS_AI_URL = "http://localhost:11434/v1"
$env:STUDYOS_AI_MODEL = "YOUR_INSTALLED_MODEL"
.\.venv\Scripts\python.exe -m uvicorn studyos:app --host 127.0.0.1 --port 8000
```

**macOS / Linux**

```bash
export STUDYOS_AI_URL="http://localhost:11434/v1"
export STUDYOS_AI_MODEL="YOUR_INSTALLED_MODEL"
.venv/bin/python -m uvicorn studyos:app --host 127.0.0.1 --port 8000
```

For a hosted provider, substitute its compatible HTTPS base URL, supported model and private API key. API keys remain server-side; do not commit them or put them in frontend code. A cloud provider may charge for requests and receive excerpts and questions. Only use materials you have permission to share.

The sidebar reports whether AI settings are configured, not whether the provider is reachable. If a request fails, check the model, key, URL and server availability. Unset the AI URL and model and restart to use offline mode again.

The model is instructed to use excerpts and cite source IDs. The app displays the retrieved evidence, but **cannot guarantee that every generated claim or citation is correct**. The model integration has a mocked regression test; actual model compatibility depends on your provider.

## Project layout

```text
StudyOS/
├── studyos.py                   # FastAPI routes, SQLite, source reading and learning engine
├── static/
│   ├── index.html               # Application shell
│   ├── styles.css               # Responsive UI
│   └── app.js                   # Client-side interactions
├── tests/
│   └── test_studyos.py          # API regression tests
├── sample_data.json             # Original sample learning material
├── demo/demo-api.js             # Browser-only local data adapter
├── scripts/build_demo.py        # Generate standalone demo
├── docs/
│   ├── index.html               # Generated demo, ready for Pages
│   └── architecture.md          # Architecture and privacy boundaries
├── .github/workflows/ci.yml     # API, JS and browser tests
├── CONTRIBUTING.md
├── SECURITY.md
├── CHANGELOG.md
├── requirements.txt
├── requirements-dev.txt
├── .gitignore
├── LICENSE
└── README.md
```

There is no npm install or frontend build process.

## Architecture

```text
Browser UI (HTML + CSS + vanilla JavaScript)
           │ Same-origin JSON / raw file uploads
           ▼
FastAPI application
  ├─ SQLite: subjects, source text, notebook, cards, reviews
  ├─ PDF/text input: pypdf + UTF-8
  ├─ Keyword ranking and cloze extraction
  ├─ Interval/ease-based review scheduler
  └─ Optional compatible language-model API
```

The machine-readable OpenAPI schema is available locally at `http://127.0.0.1:8000/openapi.json`. External-CDN interactive documentation is disabled to keep the application self-contained.

| Route | Purpose |
| --- | --- |
| GET /api/dashboard | Dashboard counts, subjects, activity |
| POST /api/sample | Load sample workspace without overwriting edits |
| POST /api/subjects | Create subject |
| GET /api/subjects/{id} | Subject details |
| DELETE /api/subjects/{id} | Delete subject and dependent data |
| POST /api/subjects/{id}/sources | Paste text |
| POST /api/subjects/{id}/upload?filename=... | Raw PDF/text upload |
| GET /api/sources/{id} | Read source |
| PUT /api/subjects/{id}/notes | Save notebook |
| POST /api/subjects/{id}/notes/generate | Draft notes |
| POST /api/subjects/{id}/ask | Search / tutor |
| POST /api/subjects/{id}/cards | Add card |
| POST /api/subjects/{id}/cards/generate | Generate cloze cards |
| GET /api/review | Due cards |
| POST /api/cards/{id}/review | Record self-rated recall |

## Storage, backup and limits

The app creates `data/studyos.db` at first launch. Stop the server and copy this database file somewhere private to back up your workspace. Restore it by replacing the file while the server is stopped. Data and databases are ignored by Git.

- Uploaded files are converted to text; original PDF bytes, formatting and images are not retained.
- File limit: 12 MiB, 300 PDF pages, 240,000 extracted characters per source. Split large books into chapters.
- Scanned PDFs require external OCR first. The application does not download videos or transcripts automatically.
- Offline retrieval uses a BM25-style keyword score with term-frequency saturation and inverse passage frequency; it is not semantic search. The note generator only processes selected passages, not an exhaustive textbook summary.
- Each subject has one editable notebook. Export Markdown if you want separate master and revision copies.
- Review ratings are self-reported, not independently graded. The schedule is a lightweight heuristic, not the full FSRS or SM-2 algorithm.
- Deletion is permanent. Removing a source does not rewrite existing notes or cards. Deleting a card also removes its review history.
- No login, sync, collaborative hosting, rubric-based exam marking, OCR or multi-user authorization yet. Do not expose this server to the network.

## Testing and contributing

Install the development requirements into your environment, then run the tests from the repository root.

```bash
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
```

If you use Windows without environment activation, substitute `.\.venv\Scripts\python.exe` for `python`. On macOS/Linux use `.venv/bin/python`.

The tests use temporary databases and mock the configured AI provider. They cover source import (including a real text-bearing PDF), notes, retrieval, sample loading, card generation, reviews, deletion, validation and basic cross-origin restrictions. GitHub Actions runs the API tests on Python 3.11 and 3.12, the browser-data adapter tests on Node.js, checks that the demo is up to date, and exercises both the server and standalone demo in Chromium. Browser test screenshots are uploaded as CI artifacts.

Run the JavaScript and demo checks locally with Node.js 22+ and Python:

```bash
node --test tests/demo.test.cjs
python scripts/build_demo.py --check
```

Optional local browser tests:

```bash
python -m pip install "playwright>=1.49,<2"
python -m playwright install chromium
python tests/browser_smoke.py
```

See the [contribution guide](CONTRIBUTING.md), [security policy](SECURITY.md) and [changelog](CHANGELOG.md).

Issues and pull requests are welcome. Please include reproduction steps, the expected and actual behaviour, and relevant test coverage. For feature proposals, open an issue before making large changes.

### Roadmap

- [x] Browser-only demo and sample workspace
- [x] Chromium smoke-test workflow
- [ ] Manual accessibility audit and expanded browser coverage
- [ ] Robust typed AI-provider adapters and citation validation
- [ ] Semantic retrieval and document-level coverage
- [ ] Multiple notebooks per subject and Markdown rendering
- [ ] Optional OCR and exam practice with configurable rubrics
- [ ] Import/export of subjects and flashcards
- [ ] An evidence-based spaced repetition implementation

## License

MIT. See [LICENSE](LICENSE).

StudyOS is an independent open-source project. Third-party dependencies have their own licenses.
