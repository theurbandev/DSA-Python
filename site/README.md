# Practice site

A static, LeetCode-style site that runs Python in the browser with [Pyodide](https://pyodide.org). No server and no account: your code and progress live in your browser's localStorage.

## Run it locally

```bash
python scripts/build_site.py          # bundles problems/ into site/data/problems.json
python -m http.server -d site 8000    # then open http://localhost:8000
```

Re-run the build after adding or editing a problem. `site/data/` is generated and git-ignored.

## Deploy

`.github/workflows/pages.yml` builds and deploys on every push to `main` that touches `problems/`, `site/` or the build script. One-time setup: in the repo's Settings > Pages, set **Source** to **GitHub Actions**.

## Problem format

Each problem is a folder under `problems/<topic>/<slug>/`:

| File | Purpose |
| --- | --- |
| `meta.json` | `{"title", "difficulty": "Easy"/"Medium"/"Hard", "topic", "order", "tags": []}` |
| `problem.md` | Statement, examples, constraints (markdown, no title line) |
| `starter.py` | `class Solution` with the method stubbed out |
| `solution.py` | Reference solution, shown after you reveal it or solve the problem |
| `tests.json` | `{"method", "params", "compare": "exact"/"unordered", "cases": [{"input": {...}, "expected": ...}]}` |
| `explanation.md` | Optional write-up shown above the solution |

Inputs are passed as keyword arguments. `unordered` ignores list order at every level (for answers like "return the groups in any order"). Floats compare with a 1e-6 tolerance, and `True` does not match `1`.

## How running works

Code runs in a Web Worker, so an infinite loop is killed after 10 seconds instead of freezing the tab. A problem counts as solved once every test passes; it stays solved even if you later break it.
