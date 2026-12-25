# Changelog

## 0.2.0 — 2026-12-25

### Added
- A sample study workspace with original learning-science passages, a notebook and three recall cards.
- Idempotent sample loading that preserves user changes.
- Standalone, browser-only demo generated from the actual application UI.
- Browser-data adapter regression tests and Chromium smoke-test workflow for the local app and static demo.
- Architecture, contribution and security documentation; structured GitHub issue templates.

### Changed
- Evidence retrieval now uses a BM25-style keyword score.
- The sidebar explicitly distinguishes a configured provider from the static demo and local workspace.

### Limitations
- The static demo uses browser storage and supports text import only. Full PDF extraction and optional AI require the Python application.
- This release is still a single-user MVP. No multi-user authentication or semantic search is included.

## 0.1.0 — 2026-12-25

- Initial local-first subject library, document import, notebook, retrieval, flashcards, review scheduling and dashboard.
- SQLite persistence, optional model-provider integration, tests and MIT licence.
