"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against exact fractions and a search through all points for every reading."""
import json, random, importlib.util, pathlib
from fractions import Fraction
from math import floor

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
X, Y = 10**9, 10**6

def brute(points, readings, extend):
    dials = {x for x, _ in points}
    def at(x):
        same = [t for d, t in points if d == x]
        return floor(Fraction(sum(same), len(same)))
    out = []
    for r in readings:
        below, above = [x for x in dials if x <= r], [x for x in dials if x >= r]
        if r in dials: out.append(at(r)); continue
        if below and above: a, b = max(below), min(above)
        else:
            a = min(dials) if above else max(dials)
            if not extend or len(dials) == 1: out.append(at(a)); continue
            b = (min if above else max)(dials - {a})
        slope = Fraction(at(b) - at(a), b - a)
        out.append(floor(at(b) + slope * (r - b)))
    return out


def case(id, hidden, points, readings, extend, explanation=None):
    got = mod.Solution().trueValues([list(p) for p in points], list(readings), extend)
    if len(points) <= 100: assert got == brute(points, readings, extend), id
    assert all(abs(x) <= X and abs(y) <= Y for x, y in points) and all(abs(r) <= X for r in readings), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "trueValues", "args": [points, readings, extend]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, q, span, high, outside=0):
    return [[rng.randint(-span, span), rng.randint(-high, high)] for _ in range(n)], [rng.randint(-span - outside, span + outside) for _ in range(q)]


rng = random.Random(5)
for _ in range(1000):
    case("check", True, *rand(rng, rng.randint(1, 8), 8, rng.choice([1, 5, 30]), rng.choice([3, 50]), 10), rng.random() < 0.6)
example = [[30, 100], [20, 60], [10, 40], [20, 71]]
tests = [
    case("s1", False, example, [15, 25, 30, 42, 0], True, "The table in the statement."),
    case("s2", False, example, [15, 25, 30, 42, 0], False, "The same points: 42 is above the highest point and gets its 100, 0 is below the lowest one and gets its 40."),
    case("s3", False, [[0, 0], [2, -5], [4, -4]], [1, 3, -1, 5], True,
         "The exact temperatures are -2.5, -4.5, 2.5 and -3.5, and each is rounded down."),
    case("h-one-point", True, [[7, -3]], [7, 8, -X, X], True),
    case("h-one-number", True, [[7, -3], [7, -4], [7, -4]], [7, 0, 9], True),
    case("h-average-of-many", True, [[0, 0], [1, 9], [0, 0], [0, 9], [3, -1], [1, 10], [3, -2], [1, 10]], [0, 1, 2, 3, 4, -1], True),
    case("h-hold-ends", True, [[5, 1], [-5, -1]], [-X, -6, -5, -4, 0, 4, 5, 6, X], False),
    case("h-flat", True, [[3, 8], [1, 8], [2, 8]], [-X, 1, 2, 3, X], True),
    case("h-outer-slopes", True, [[0, 0], [10, 100], [11, 90], [1, 50]], [-3, 0, 5, 11, 12, 20], True),
    case("h-steep", True, [[X, Y], [X - 1, -Y], [-X, -Y], [1 - X, Y]], [-X, X, 0, 1, -1, X - 2, 2 - X], True),
    case("h-far", True, [[X, Y], [X - 1, -Y]], [-X, X, 0], True),
    case("h-wide", True, [[-X, -Y], [X, Y - 1]], [-X, X, 0, 1, -1, 999999999, -999999999, 123456789], True),
    case("h-whole-results", True, [[0, 0], [49, 49 * 29], [100, 49 * 29 + 51 * 7]], list(range(-10, 111)), True),
]
for i, (n, q, span, high, outside, extend) in enumerate([(10, 40, 40, 30, 20, True), (60, 200, 50, 1000, 20, False), (100, 300, 10**6, Y, 10**5, True), (100, 300, X, Y, 0, True), (2000, 300, 200, 100, 50, True)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, q, span, high, outside), extend))
tests.append(case("h-large", True, *rand(rng, 4000, 4500, 10**7, 9999), True))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
