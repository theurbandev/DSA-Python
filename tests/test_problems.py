"""Runs every problem's tests.json against solution.py, starter.py or attempt.py.

    pytest                              # check the reference solutions
    pytest --target attempt             # check your attempts (problems without attempt.py are skipped)
    pytest --target attempt -k valid_anagram
"""
import copy
import importlib.util
import json
from pathlib import Path

import pytest

PROBLEMS = Path(__file__).resolve().parent.parent / "problems"
REQUIRED_FILES = ["problem.md", "meta.json", "starter.py", "solution.py", "tests.json"]
REQUIRED_META = {"title", "difficulty", "topic", "order"}


def problem_dirs():
    return sorted(p.parent for p in PROBLEMS.glob("*/*/tests.json"))


def load_solution_class(path: Path):
    spec = importlib.util.spec_from_file_location(f"_dsa_{path.parent.name}_{path.stem}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.Solution


def normalize(value, compare):
    if compare == "unordered":
        return sorted(value, key=repr)
    return value


def cases():
    for d in problem_dirs():
        spec = json.loads((d / "tests.json").read_text())
        for i, case in enumerate(spec["cases"]):
            yield pytest.param(d, spec, case, id=f"{d.name}-{i}")


@pytest.mark.parametrize("problem_dir, spec, case", list(cases()))
def test_case(problem_dir, spec, case, request):
    target = request.config.getoption("--target")
    path = problem_dir / f"{target}.py"
    if not path.exists():
        pytest.skip(f"no {target}.py (run: python practice.py start {problem_dir.name})")

    method = getattr(load_solution_class(path)(), spec["method"])
    kwargs = {name: copy.deepcopy(case["input"][name]) for name in spec["params"]}
    got = method(**kwargs)

    compare = spec.get("compare", "exact")
    assert normalize(got, compare) == normalize(case["expected"], compare), (
        f"{spec['method']}({case['input']}) returned {got!r}, expected {case['expected']!r}"
    )


@pytest.mark.parametrize("problem_dir", problem_dirs(), ids=lambda d: d.name)
def test_problem_folder_is_complete(problem_dir):
    for name in REQUIRED_FILES:
        assert (problem_dir / name).exists(), f"{problem_dir.name} is missing {name}"
    meta = json.loads((problem_dir / "meta.json").read_text())
    assert REQUIRED_META <= meta.keys(), f"meta.json missing {REQUIRED_META - meta.keys()}"
    spec = json.loads((problem_dir / "tests.json").read_text())
    assert spec.get("compare", "exact") in {"exact", "unordered"}
    for case in spec["cases"]:
        assert set(case["input"]) == set(spec["params"]), f"case inputs don't match params: {case}"
