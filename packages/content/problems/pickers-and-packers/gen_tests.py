"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible split (small cases) and a table over the number of packers (medium ones)."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def every_split(minutes):
    n = len(minutes)
    return min(sum(m[i in packers] for i, m in enumerate(minutes)) for packers in map(set, combinations(range(n), n // 2)))


def table(minutes):
    best = {0: 0}
    for pick, pack in minutes:
        after = {}
        for j, t in best.items():
            for k, v in ((j, t + pick), (j + 1, t + pack)): after[k] = min(after.get(k, v), v)
        best = after
    return best[len(minutes) // 2]


def case(id, hidden, minutes, explanation=None):
    got = mod.Solution().leastMinutes([list(m) for m in minutes])
    if len(minutes) <= 12: assert got == every_split(minutes), id
    if len(minutes) <= 400: assert got == table(minutes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leastMinutes", "args": [minutes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top): return [[rng.randint(1, top), rng.randint(1, top)] for _ in range(n)]


rng = random.Random(4)
for _ in range(300): case("check", True, rand(rng, rng.choice([2, 4, 6, 8]), rng.choice([3, 20, 1000])))
tests = [
    case("s1", False, [[30, 45], [20, 60], [50, 40], [70, 35]], "Helpers 0 and 1 pick: 30 + 20. Helpers 2 and 3 pack: 40 + 35."),
    case("s2", False, [[10, 15], [10, 40], [10, 90], [80, 70]],
         "Three helpers are faster at picking, but only two may pick. Helpers 1 and 2 pick (10 + 10), helpers 0 and 3 pack (15 + 70)."),
    case("s3", False, [[1, 3], [100, 150]], "Helper 0 packs and helper 1 picks: 3 + 100. The other way round takes 1 + 150."),
    case("h-pair", True, [[5, 5], [5, 5]]),
    case("h-all-better-at-picking", True, [[1, 100], [2, 90], [3, 80], [4, 70], [5, 60], [6, 50]]),
    case("h-all-better-at-packing", True, [[100, 1], [90, 2], [80, 3], [70, 4]]),
    case("h-ties", True, [[10, 20], [20, 30], [30, 40], [40, 50], [7, 17], [3, 1]]),
    case("h-big", True, [[10**9, 10**9]] * 300),
    case("h-far-apart", True, [[1, 10**9], [10**9, 1]] * 100),
]
for i, (n, top) in enumerate([(12, 10), (40, 50), (200, 10**4), (400, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, top)))
tests.append(case("h-large", True, rand(rng, 14000, 9999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
