# Architecture and data boundaries

StudyOS has two execution modes. Both reuse the same HTML, CSS and client application.

| Component | Local Python app | Standalone browser demo |
| --- | --- | --- |
| Persistence | SQLite database file | Browser localStorage, with memory fallback |
| Source import | Text and text-bearing PDF | UTF-8 text formats only |
| Tutoring | Ranked passages; optional configured AI | Ranked passages only |
| Review | Stored schedule and review history | Browser-local schedule and history |
| Network | Loopback HTTP; AI network optional | No network requests by application code |

## Local mode

```
Browser shell
  └─ static/app.js
       └─ same-origin /api
            ├─ input validation and localhost guard
            ├─ SQLite subjects, sources, notes, cards, reviews
            ├─ pypdf text extraction
            ├─ retrieval and extractive drafting
            ├─ self-rated interval scheduler
            └─ optional configured chat-completions API
```

Source text remains in SQLite. The tutor retrieves passages and, only when a provider is configured, sends those selected excerpts and the question to the specified endpoint. The provider can return inaccurate claims; neither the software nor the model independently guarantees citations.

The review schedule is an interpretable heuristic (interval/ease and four self-selected recall ratings), not an implementation of FSRS. It does not automatically grade knowledge.

## Demo mode

`scripts/build_demo.py` embeds the original sample dataset and a separate in-browser adapter in `docs/index.html`. A static host needs only to serve this single file. Application routes are handled by the adapter instead of the network. The browser adapter is not a security boundary, and it does not have identical limits or durability to SQLite.

Use the demo for evaluation and disposable practice, not as a substitute for the backed-up local application. Reset discards the demo's saved state. It never interacts with the user's Python database.

## Retrieval

The Python application segments source text into short passages, removes common words and ranks matching passages with a BM25-style score. Inverse passage frequency reduces the effect of common terms; frequency saturation limits repeated keywords. Retrieved evidence includes its source identifier. Notes are still extractive offline drafts.

This technique is explainable and lightweight, but it misses paraphrases and synonyms without shared words. Semantic retrieval and explicit page-level citations are planned improvements.

## Development

The single generated demo should remain in sync with source files:

```bash
python scripts/build_demo.py
python scripts/build_demo.py --check
```

Test coverage includes API functions with temporary databases, mocked AI integration, demo adapter behavior, generated-demo consistency and Chromium user workflows.
