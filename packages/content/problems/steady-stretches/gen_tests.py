"""Regenerates tests.json deterministically from the Python reference solution. Small cases are
cross-checked against every split in exact fractions, large ones against a second DP that adds up
the errors themselves. Both keep the second best split too, to prove that the best one is clear."""
import json, random, importlib.util, pathlib, time
from fractions import Fraction
from heapq import nsmallest
from itertools import combinations
from math import comb

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def every_split(wind, k):
    n = len(wind)
    def error(a, b):
        mean = Fraction(sum(wind[a:b]), b - a)
        return sum((x - mean) ** 2 for x in wind[a:b])
    errors = {(a, b): error(a, b) for a in range(n) for b in range(a + 1, n + 1)}
    return nsmallest(2, ((sum(errors[p] for p in zip(s, s[1:] + (n,))), s) for c in combinations(range(1, n), k - 1) for s in [(0,) + c]))


def two_best(wind, k):
    """Like every_split, by DP over the two best splits of every prefix."""
    n = len(wind)
    layer = [[(0.0, ())]] + [[] for _ in range(n)]
    for _ in range(k):
        new = [[] for _ in range(n + 1)]
        for end in range(1, n + 1):
            mean = error = 0.0
            found = []
            for a in range(end - 1, -1, -1):  # the stretch grows to the left
                d = wind[a] - mean
                mean += d / (end - a)
                error += d * (wind[a] - mean)
                for e, s in layer[a]: found.append((e + error, s, a))
            new[end] = [(e, s + (a,)) for e, s, a in nsmallest(2, found, key=lambda f: f[0])]
        layer = new
    return layer[n]


def case(id, hidden, wind, k, explanation=None):
    n = len(wind)
    assert 1 <= n <= 400 and 1 <= k <= min(8, n) and all(abs(x) <= 1000 for x in wind), id
    got = mod.Solution().steadyStretches(list(wind), k)
    small = n <= 30 and comb(n - 1, k - 1) <= 5000
    best = every_split(wind, k) if small else two_best(wind, k)
    assert tuple(got) == best[0][1], (id, got, best)
    assert len(best) == 1 or best[1][0] - best[0][0] >= 0.0011, (id, "no clear best split")
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "steadyStretches", "args": [wind, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def levels(rng, n, parts, height, noise):
    """Readings that wobble around `parts` levels."""
    cuts = [0] + sorted(rng.sample(range(1, n), parts - 1)) + [n]
    wind = []
    for a, b in zip(cuts, cuts[1:]):
        level = rng.randint(-height, height)
        wind += [max(-1000, min(1000, level + rng.randint(-noise, noise))) for _ in range(b - a)]
    return wind


rng = random.Random(280)
tests = [
    case("s1", False, [2, 2, 3, 9, 8, 9, 4, 5], 3, "The errors are 2/3, 2/3 and 1/2, as in the table."),
    case("s2", False, [6, -2, 0, -1, -1], 2, "The 6 stands alone with error 0. The other four have the average -1 and the error 1 + 1 + 0 + 0 = 2."),
    case("s3", False, [8, 0, 9, 3, 9], 3, "8 and 0 stand alone. The readings 9, 3, 9 have the average 7 and the error 4 + 16 + 4 = 24."),
    case("h-single", True, [-5], 1),
    case("h-one-stretch", True, [4, 4, -9, 1000, 3], 1),
    case("h-all-alone", True, [7, 7, 7, 7, 7, 7, 7, 7], 8),
    case("h-two", True, [3, 3], 2),
    case("h-last-alone", True, [5] * 20 + [6], 2),
    case("h-clear-levels", True, [-3] * 7 + [0] * 2 + [-3] * 5 + [4] * 9 + [3] * 4, 5),
    case("h-long-and-short", True, [1, 0] * 10 + [5, 9, 5], 2),
    case("h-extremes", True, [1000] * 150 + [-1000] * 101 + [999] * 149, 3),
    case("h-high-level", True, [1000] * 130 + [998] * 140 + [1000] * 130, 3),
]
for i, (n, parts, k, height, noise) in enumerate([(9, 3, 4, 9, 2), (14, 4, 4, 20, 8), (18, 5, 5, 1000, 300), (30, 3, 3, 5, 9), (80, 8, 6, 100, 60), (150, 5, 8, 300, 200)]):
    tests.append(case(f"h-rand-{i}", True, levels(rng, n, parts, height, noise), k))
tests.append(case("h-large-noise", True, [rng.randint(-1000, 1000) for _ in range(400)], 7))
tests.append(case("h-large", True, levels(rng, 400, 12, 800, 400), 8))
tests.append(case("h-large-one-cut", True, levels(rng, 400, 6, 500, 300), 2))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
t0 = time.perf_counter(); mod.Solution().steadyStretches([rng.randint(-1000, 1000) for _ in range(400)], 8); print("largest:", round(time.perf_counter() - t0, 3), "s")
