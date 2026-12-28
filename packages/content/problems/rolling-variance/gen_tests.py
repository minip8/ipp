"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the definition of the variance in exact fractions."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(window, values):
    out = []
    for i in range(len(values)):
        last = values[max(0, i + 1 - window):i + 1]
        mean = Fraction(sum(last), len(last))
        out.append([math.floor(mean), math.floor(sum((v - mean) ** 2 for v in last) / len(last))])
    return out


def case(id, hidden, window, values, explanation=None):
    o = mod.RollingStats(window)
    got = [o.add(v) for v in values]
    if len(values) * min(window, len(values)) <= 50000: assert got == brute(window, values), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [window], "calls": [{"method": "add", "args": [v]} for v in values], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def walk(rng, n, start, step):
    out = [start]
    for _ in range(n - 1):
        out.append(max(-10**6, min(10**6, out[-1] + rng.randint(-step, step))))
    return out


M = 10**6
rng = random.Random(222)
tests = [
    case("s1", False, 3, [4, 7, 10, -20, 5], "The first two results cover one and two prices. From the fourth on, the oldest price has left the window."),
    case("s2", False, 2, [-1, -2, -2, -3], "The mean of -1 and -2 is -1.5, rounded down to -2. The variance is 0.25, rounded down to 0."),
    case("s3", False, 1, [8, -3, 1000000], "With a window of one price, the mean is that price and the variance is 0."),
    case("h-single", True, 1000, [-7]),
    case("h-zeros", True, 4, [0, 0, 0, 0, 0, 5, 0, 0, 0, 0]),
    case("h-exactly-full", True, 5, [1, 2, 3, 4, 5]),
    case("h-close-together", True, 7, [M - x for x in (0, 1, 0, 2, 0, 3, 1, 0, 0, 5, 9, 2, 0, 1, 1, 1, 1, 1, 1, 1)]),
    case("h-far-apart", True, 4, [M, -M, M, -M, M, M, M, M, -M, -M, -M, -M, 0]),
    case("h-negative-means", True, 3, [-1, 0, 0, 0, -1, -1, 0, -5, 2, 2, 2, -7]),
    case("h-spike-leaves", True, 3, [1, 1, M, 1, 1, 1, -M, 2, 4, 6]),
]
for i, (w, n, start, step) in enumerate([(3, 60, 0, 5), (10, 400, -50, 20), (64, 700, 999000, 3), (100, 500, -999900, 2)]):
    tests.append(case(f"h-rand-{i}", True, w, walk(rng, n, start, step)))
tests.append(case("h-large", True, 1000, [rng.choice([-M, M, rng.randint(-M, M)]) for _ in range(1800)]))
tests.append(case("h-large-close", True, 1000, walk(rng, 2200, M - 40, 2)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
