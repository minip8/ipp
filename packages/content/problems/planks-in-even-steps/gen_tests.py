"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every choice of three planks (small cases) and a fresh recount after every event."""
import json, random, importlib.util, pathlib
from collections import Counter
from itertools import combinations
from math import comb

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def racks(events):
    rack = []
    for x, added in events:
        rack = rack + [x] if added else [y for y in rack if y != x]
        yield rack


def brute(events, step):
    return [sum(b - a == step == c - b for a, b, c in combinations(sorted(rack), 3)) for rack in racks(events)]


def recount(events, step):
    out = []
    for rack in racks(events):
        n = Counter(rack)
        out.append(sum(comb(k, 3) if step == 0 else k * n[x + step] * n[x + 2 * step] for x, k in list(n.items())))
    return out


def case(id, hidden, events, step, explanation=None):
    got = mod.Solution().countSteps([list(e) for e in events], step)
    if len(events) <= 60: assert got == brute(events, step), id
    if len(events) <= 700: assert got == recount(events, step), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countSteps", "args": [events, step]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lengths, sell): return [[rng.choice(lengths), int(rng.random() >= sell)] for _ in range(n)]


rng = random.Random(591)
B = 10**9
tests = [
    case("s1", False, [[10, 1], [20, 1], [15, 1], [15, 1], [25, 1], [20, 0]], 5,
         "10, 15, 20 fit after the third event, twice after the fourth. The 25 adds 15, 20, 25 twice. Without the 20 nothing fits."),
    case("s2", False, [[7, 1], [7, 1], [7, 1], [8, 1], [7, 1], [7, 0], [7, 1]], 0,
         "With step 0 the three planks must be equally long: one way with three planks of 7, four ways with four of them, and none after they are sold."),
    case("s3", False, [[4, 1], [6, 1], [9, 0], [8, 1], [6, 1], [6, 0], [6, 1]], 2,
         "There is no 9 to sell. 4, 6, 8 fit once, then twice with a second 6. Selling 6 takes both away, and the last 6 brings one way back."),
    case("h-one", True, [[1, 1]], 0),
    case("h-sell-nothing", True, [[5, 0], [5, 0], [5, 1], [5, 0], [5, 0]], 3),
    case("h-each-place", True, [[3, 1], [5, 1], [1, 1], [1, 0], [7, 1], [5, 0], [1, 1], [5, 1], [7, 0], [9, 1], [7, 1]], 2),
    case("h-far", True, [[B, 1], [B // 2, 1], [1, 1], [B // 2 + 1, 1], [B - 1, 1], [B // 2, 0], [B // 2, 1]], B // 2 - 1),
    case("h-step-too-big", True, [[1, 1], [B, 1], [B, 1], [1, 0], [B, 0]], B),
    case("h-same-step-zero", True, rand(rng, 50, [3, 4], 0.06), 0),
]
for i, (n, lengths, sell, step) in enumerate([(50, range(1, 8), 0.2, 1), (60, range(1, 10), 0.1, 2), (60, range(10, 100, 10), 0.15, 10),
                                              (400, range(1, 30), 0.1, 3), (600, range(1, 12), 0.02, 1), (700, range(1, 5), 0.01, 0)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, lengths, sell), step))
tests.append(case("h-big-counts", True, [[1 + j % 3, 1] for j in range(1500)] + [[2, 0]], 1))
spread = list(range(1, 4001))
rng.shuffle(spread)
tests.append(case("h-large", True, [[x, 1] for x in spread] + rand(rng, 4000, range(1, 4001), 0.3), 7))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
for t in tests[:3]: print(t["expected"])
