"""Bundle every problem folder into site/data/problems.json for the practice site.

Usage:
    python scripts/build_site.py                 # reads problems/, writes site/data/problems.json
    python scripts/build_site.py --problems DIR --out FILE

Each problem folder must hold meta.json, problem.md, starter.py, solution.py and
tests.json. An optional explanation.md is shown with the solution.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REQUIRED = ("meta.json", "problem.md", "starter.py", "solution.py", "tests.json")
DIFFICULTIES = ("Easy", "Medium", "Hard")


class BuildError(Exception):
    pass


def load_problem(folder: Path) -> dict:
    missing = [f for f in REQUIRED if not (folder / f).is_file()]
    if missing:
        raise BuildError(f"{folder}: missing {', '.join(missing)}")

    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
    tests = json.loads((folder / "tests.json").read_text(encoding="utf-8"))

    for key in ("title", "difficulty", "topic"):
        if not meta.get(key):
            raise BuildError(f"{folder}/meta.json: '{key}' is required")
    if meta["difficulty"] not in DIFFICULTIES:
        raise BuildError(f"{folder}/meta.json: difficulty must be one of {DIFFICULTIES}")
    if not tests.get("method"):
        raise BuildError(f"{folder}/tests.json: 'method' is required")
    if tests.get("compare", "exact") not in ("exact", "unordered"):
        raise BuildError(f"{folder}/tests.json: compare must be 'exact' or 'unordered'")
    cases = tests.get("cases")
    if not isinstance(cases, list) or not cases:
        raise BuildError(f"{folder}/tests.json: 'cases' must be a non-empty list")
    for i, case in enumerate(cases):
        if not isinstance(case.get("input"), dict) or "expected" not in case:
            raise BuildError(f"{folder}/tests.json: case {i} needs an 'input' object and 'expected'")

    explanation = folder / "explanation.md"
    return {
        "slug": folder.name,
        "path": folder.relative_to(ROOT).as_posix() if folder.is_relative_to(ROOT) else folder.as_posix(),
        "title": meta["title"],
        "difficulty": meta["difficulty"],
        "topic": meta["topic"],
        "order": meta.get("order", 1_000_000),
        "description": (folder / "problem.md").read_text(encoding="utf-8"),
        "starter": (folder / "starter.py").read_text(encoding="utf-8"),
        "solution": (folder / "solution.py").read_text(encoding="utf-8"),
        "explanation": explanation.read_text(encoding="utf-8") if explanation.is_file() else "",
        "tests": {"method": tests["method"], "compare": tests.get("compare", "exact"), "cases": cases},
    }


def build(problems_dir: Path) -> list[dict]:
    folders = sorted({p.parent for p in problems_dir.rglob("meta.json")})
    problems, errors = [], []
    for folder in folders:
        try:
            problems.append(load_problem(folder))
        except (BuildError, json.JSONDecodeError) as e:
            errors.append(str(e))
    if errors:
        raise BuildError("\n".join(errors))
    slugs = [p["slug"] for p in problems]
    dupes = {s for s in slugs if slugs.count(s) > 1}
    if dupes:
        raise BuildError(f"duplicate problem folder names: {', '.join(sorted(dupes))}")
    problems.sort(key=lambda p: (p["topic"], p["order"], p["title"]))
    return problems


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--problems", type=Path, default=ROOT / "problems")
    ap.add_argument("--out", type=Path, default=ROOT / "site" / "data" / "problems.json")
    args = ap.parse_args()
    try:
        problems = build(args.problems.resolve())
    except BuildError as e:
        print(f"build failed:\n{e}", file=sys.stderr)
        return 1
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps({"problems": problems}, indent=1), encoding="utf-8")
    print(f"wrote {len(problems)} problems to {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
