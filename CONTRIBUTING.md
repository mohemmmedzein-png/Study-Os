# Contributing to StudyOS

StudyOS welcomes specific, reproducible improvements that help learners use their own materials and retain control of their data.

## Start with an issue

For bugs, include OS, Python/browser version, exact reproduction steps and expected versus actual behavior. Include minimal synthetic source text, not private textbook notes or API credentials. For larger features, explain the learning problem and proposed approach first.

## Development setup

1. Fork the repository and create a feature branch.
2. Install Python development dependencies: `python -m pip install -r requirements-dev.txt`.
3. Run `python -m unittest discover -s tests -v`.
4. With Node.js installed, run `node --test tests/demo.test.cjs`.
5. If editing the UI, sample data or demo adapter, run `python scripts/build_demo.py` and commit the generated `docs/index.html`. The consistency check must pass.
6. For browser changes, install Playwright and Chromium and run `python tests/browser_smoke.py`.

Prefer small, scoped pull requests. Update documentation and add a regression test for behavior changes. Be transparent about limitations and tests you could not run.

## Directions for contributions

- Improve import diagnostics, accessible navigation and mobile layout.
- Improve passage ranking and source references with reproducible examples.
- Add reliable subject export and import.
- Explore stronger scheduling algorithms with documented assumptions.
- Improve the optional AI interface without making an API key mandatory.

Do not commit private notes, tokens, databases or generated caches.
