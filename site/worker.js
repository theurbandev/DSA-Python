// Runs user code in Pyodide off the main thread, so an infinite loop can be
// killed by terminating the worker instead of freezing the page.
import { loadPyodide } from "https://cdn.jsdelivr.net/npm/pyodide@314.0.8/pyodide.mjs";

const HARNESS = String.raw`
import copy, io, json, math, sys, time, traceback, contextlib

def _canon(v):
    if isinstance(v, tuple):
        v = list(v)
    if isinstance(v, list):
        return [_canon(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _canon(x) for k, x in v.items()}
    if isinstance(v, set):
        return sorted((_canon(x) for x in v), key=repr)
    return v

def _equal(a, b):
    # True must not pass for 1, or 0 for False.
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    num = (int, float)
    if isinstance(a, num) and isinstance(b, num) and (isinstance(a, float) or isinstance(b, float)):
        return math.isclose(a, b, rel_tol=1e-6, abs_tol=1e-6)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_equal(a[k], b[k]) for k in a)
    return a == b

def _unordered(v):
    if isinstance(v, list):
        return sorted((_unordered(x) for x in v), key=lambda x: json.dumps(x, sort_keys=True))
    return v

def _fmt(v):
    try:
        return json.dumps(v)
    except TypeError:
        return repr(v)

def run_tests(code, spec_json):
    spec = json.loads(spec_json)
    method = spec["method"]
    compare = spec.get("compare", "exact")
    ns = {"__name__": "__main__"}
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            exec(compile(code, "solution.py", "exec"), ns)
    except BaseException:
        return json.dumps({"error": traceback.format_exc(limit=-3), "stdout": out.getvalue(), "cases": []})
    cls = ns.get("Solution")
    if cls is None or not hasattr(cls, method):
        return json.dumps({"error": f"Expected class Solution with a method named {method}().", "stdout": out.getvalue(), "cases": []})
    results = []
    for case in spec["cases"]:
        args = copy.deepcopy(case["input"])
        buf = io.StringIO()
        r = {"input": {k: _fmt(v) for k, v in case["input"].items()}, "expected": _fmt(case["expected"])}
        t0 = time.perf_counter()
        try:
            with contextlib.redirect_stdout(buf):
                got = getattr(cls(), method)(**args)
            got = _canon(got)
            exp = case["expected"]
            if compare == "unordered":
                ok = _equal(_unordered(got), _unordered(exp))
            else:
                ok = _equal(got, exp)
            r.update(passed=ok, actual=_fmt(got))
        except BaseException:
            tb = traceback.format_exc()
            # Drop harness frames; keep the user's.
            lines = tb.splitlines()
            keep = [l for i, l in enumerate(lines) if "<exec>" not in l]
            r.update(passed=False, error="\n".join(keep))
        r["ms"] = round((time.perf_counter() - t0) * 1000, 2)
        r["stdout"] = buf.getvalue()
        results.append(r)
    return json.dumps({"error": None, "stdout": out.getvalue(), "cases": results})
`;

let pyodideReady = (async () => {
  const py = await loadPyodide();
  py.runPython(HARNESS);
  return py;
})();

self.onmessage = async (e) => {
  const { id, code, spec } = e.data;
  try {
    const py = await pyodideReady;
    if (id === "warmup") {
      self.postMessage({ id, ready: true });
      return;
    }
    const runTests = py.globals.get("run_tests");
    const out = runTests(code, JSON.stringify(spec));
    runTests.destroy();
    self.postMessage({ id, result: JSON.parse(out) });
  } catch (err) {
    self.postMessage({ id, fatal: String(err && err.message ? err.message : err) });
  }
};
