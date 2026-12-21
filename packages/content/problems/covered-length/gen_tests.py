"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an event sweep."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def sweep(intervals):
    ev = sorted([(s, 1) for s, _ in intervals] + [(e, -1) for _, e in intervals])
    total, count, prev = 0, 0, None
    for x, d in ev:
        if count > 0: total += x - prev
        count += d; prev = x
    return total


def case(id, hidden, intervals, explanation=None):
    got = mod.Solution().coveredLength([list(iv) for iv in intervals])
    assert got == sweep(intervals), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "coveredLength", "args": [intervals]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lo, hi, maxlen):
    out = []
    for _ in range(n):
        s = rng.randint(lo, hi - 1); out.append([s, min(hi, s + rng.randint(1, maxlen))])
    return out


rng = random.Random(43)
tests = [
    case("s1", False, [[1, 4], [2, 6], [8, 10], [10, 11]], "[1, 6] and [8, 11]: 5 + 3."),
    case("s2", False, [[0, 10], [2, 3], [4, 5]], "The first interval contains the others."),
    case("s3", False, [[5, 7]], "A single interval."),
    case("h-unsorted", True, [[10, 12], [1, 3], [2, 11]]),
    case("h-identical", True, [[1, 2]] * 5),
    case("h-negative", True, [[-5, -1], [-3, 2], [4, 6]]),
    case("h-full-range", True, [[-10**9, 10**9], [0, 1]]),
    case("h-disjoint-extremes", True, [[-10**9, -10**9 + 1], [10**9 - 1, 10**9]]),
]
for i, (n, lo, hi, ml) in enumerate([(5, 0, 20, 5), (50, -100, 100, 20), (500, -10**6, 10**6, 10**4), (3000, -10**9, 10**9, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, lo, hi, ml)))
tests.append(case("h-large", True, rand(rng, 12000, -10**9, 10**9, 10**5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
