"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying a start at every half metre of the run."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(metres, stretch):
    # Every boundary lies on a whole metre, so half metres also cover starts between boundaries.
    shortest = None
    for x in range(0, 2 * (sum(metres) - stretch) + 1):
        lo, hi, at, time = Fraction(x, 2), Fraction(x, 2) + stretch, 0, Fraction(0)
        for d in metres:
            inside = min(hi, at + d) - max(lo, at)
            if d and inside > 0: time += Fraction(10 * inside) / d
            elif d == 0 and lo < at < hi: time += 10
            at += d
        if shortest is None or time < shortest: shortest = time
    if shortest is None: return []
    speed = stretch / shortest
    return [speed.numerator, speed.denominator]


def case(id, hidden, metres, stretch, explanation=None):
    got = mod.Solution().fastestStretch(list(metres), stretch)
    if len(metres) * sum(metres) <= 40000: assert got == brute(metres, stretch), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fastestStretch", "args": [metres, stretch]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(61)
for _ in range(300):
    n, top = rng.randint(1, 7), rng.choice([2, 6, 15])
    metres = [rng.choice([0, rng.randint(0, top), top]) for _ in range(n)]
    case("check", True, metres, rng.randint(1, max(1, sum(metres) + 1)))

tests = [
    case("s1", False, [20, 50, 60, 10], 80, "The last 20 metres of interval 1 and all of interval 2: 80 metres in 4 + 10 = 14 seconds."),
    case("s2", False, [30, 0, 30, 40], 50, "The last 50 metres of the run: 10 metres in 10/3 seconds and 40 metres in 10 seconds. 50 metres in 40/3 seconds is 15/4 metres per second."),
    case("s3", False, [25, 25, 40], 100, "The whole run is only 90 metres long."),
    case("h-inside-one", True, [5, 90, 5], 30),
    case("h-whole-run", True, [7, 0, 11, 3], 21),
    case("h-one-interval", True, [500], 1),
    case("h-no-movement", True, [0, 0, 0], 1),
    case("h-stop-inside", True, [12, 0, 0, 12, 1, 12, 9], 20),
    case("h-stops-at-ends", True, [0, 0, 10, 10, 0], 20),
    case("h-start-on-boundary", True, [10, 60, 50, 20], 80),
    case("h-steady", True, [40] * 200, 1234),
]
for i, (n, top, stretch) in enumerate([(12, 20, 45), (30, 30, 200), (40, 25, 7), (2000, 500, 40009)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], stretch))
tests.append(case("h-fast-sled", True, [500 - (i * i) % 7 for i in range(2500)], 10**6))
tests.append(case("h-large", True, [rng.randint(0, 9) for _ in range(80000)], 160001))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
