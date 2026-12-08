# DSA-Python

Practice problems for coding interviews, in Python.

## Layout

```
problems/<topic>/<problem>/
  problem.md     statement, examples, constraints
  meta.json      title, difficulty, topic, order, tags
  starter.py     blank `class Solution` to solve in
  solution.py    reference solution
  tests.json     method name, params, compare mode ("exact" or "unordered"), cases
```

## Practising

```
pip install -r requirements-dev.txt
python practice.py list
python practice.py start valid_anagram   # creates attempt.py from starter.py (git-ignored)
python practice.py test valid_anagram    # runs your attempt against tests.json
```

`pytest` on its own checks every reference solution. `pytest --target attempt` checks all your attempts.

## Adding a problem

Make a new folder with the five files above. `pytest` fails if one is missing or if a case's inputs don't match `params`.
