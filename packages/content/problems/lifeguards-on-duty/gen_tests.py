"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look at every shift for every stretch."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(shifts):
    cuts = sorted({t for s in shifts for t in s[1:]})
    return [[a, b] + sorted({g for g, s, e in shifts if s <= a and b <= e}) for a, b in zip(cuts, cuts[1:])]


def case(id, hidden, shifts, explanation=None):
    got = mod.Solution().timeline([list(s) for s in shifts])
    assert got == brute(shifts), id
    assert sum(map(len, got)) <= 10**5, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "timeline", "args": [shifts]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, guards, span, longest):
    shifts = []
    for _ in range(n):
        start = rng.randint(0, span - 1)
        shifts.append([rng.randint(1, guards), start, min(span, start + rng.randint(1, longest))])
    return shifts


rng = random.Random(759)
for _ in range(3000):
    shifts = rand(rng, rng.randint(1, 7), rng.randint(1, 4), rng.randint(2, 20), rng.randint(1, 12))
    assert mod.Solution().timeline([list(s) for s in shifts]) == brute(shifts), shifts

tests = [
    case("s1", False, [[4, 0, 30], [2, 20, 50], [4, 60, 70]], "The cuts are at 0, 20, 30, 50, 60 and 70. Nobody is on duty from 50 to 60, and that stretch is listed without guards."),
    case("s2", False, [[3, 10, 40], [3, 20, 60], [3, 60, 70]], "Guard 3 is on duty all the time, but every start and end is a cut. From 20 to 40 two shifts of the same guard run, and the guard is listed once."),
    case("s3", False, [[9, 5, 8], [1, 5, 8], [5, 5, 6]], "All start at 5, so the first stretch is 5 to 6 with all three guards in increasing order. Nothing is listed before 5."),
    case("h-one", True, [[10**9, 0, 10**9]]),
    case("h-same-shift-twice", True, [[7, 3, 9], [7, 3, 9]]),
    case("h-hand-over", True, [[1, 0, 10], [2, 10, 20], [1, 20, 30], [3, 10, 20]]),
    case("h-nested-same-guard", True, [[6, 0, 100], [6, 10, 20], [6, 15, 90], [2, 20, 95]]),
    case("h-touching-same-guard", True, [[5, 30, 40], [5, 20, 30], [5, 10, 20], [8, 50, 51]]),
    case("h-far-apart", True, [[2, 999999998, 999999999], [1, 0, 1], [3, 500000000, 500000001]]),
    case("h-stairs", True, [[20 - i, i, 40 - i] for i in range(20)]),
]
for i, a in enumerate([(8, 3, 20, 8), (30, 5, 60, 20), (60, 1000, 1000, 100), (150, 10, 400, 30), (200, 10**9, 10**9, 10**7)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 2600, 900, 10**6, 700)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
