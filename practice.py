"""Small helper for practising a problem.

    python practice.py list                 # show all problems
    python practice.py start valid_anagram  # copy starter.py to attempt.py (won't overwrite)
    python practice.py test valid_anagram   # run your attempt.py against tests.json
"""
import shutil
import subprocess
import sys
from pathlib import Path

PROBLEMS = Path(__file__).resolve().parent / "problems"


def find(slug):
    matches = [p for p in PROBLEMS.glob(f"*/{slug}") if p.is_dir()]
    if not matches:
        sys.exit(f"No problem named {slug!r}. Try: python practice.py list")
    return matches[0]


def main(argv):
    if len(argv) < 1 or argv[0] not in {"list", "start", "test"}:
        sys.exit(__doc__)
    cmd = argv[0]
    if cmd == "list":
        for d in sorted(PROBLEMS.glob("*/*/")):
            print(f"{d.parent.name}/{d.name}")
        return
    if len(argv) < 2:
        sys.exit(__doc__)
    d = find(argv[1])
    attempt = d / "attempt.py"
    if cmd == "start":
        if attempt.exists():
            print(f"{attempt} already exists; keeping it.")
        else:
            shutil.copy(d / "starter.py", attempt)
            print(f"Created {attempt}")
        return
    sys.exit(subprocess.call(
        [sys.executable, "-m", "pytest", "tests/test_problems.py", "--target", "attempt",
         "-k", f"test_case and {d.name}", "-q"],
        cwd=Path(__file__).resolve().parent,
    ))


if __name__ == "__main__":
    main(sys.argv[1:])
