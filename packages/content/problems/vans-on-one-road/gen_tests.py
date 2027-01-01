"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every way of choosing the vans and, for longer lists, against a search through all vans."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(vans, drops):
    best = float("inf")
    for plan in itertools.product(range(len(vans)), repeat=len(drops)):
        at, driven = list(vans), 0
        for v, d in zip(plan, drops):
            driven += at[v] + d
            at[v] = d
        best = min(best, driven)
    return best


def scan(vans, drops):
    at, driven = list(vans), 0
    for d in drops:
        v = at.index(min(at))
        driven += at[v] + d
        at[v] = d
    return driven


def case(id, hidden, vans, drops, explanation=None):
    assert 1 <= len(vans) <= 10**5 and all(0 <= v <= 10**9 for v in vans)
    assert 1 <= len(drops) <= 10**5 and all(1 <= d <= 10**9 for d in drops)
    got = mod.Solution().shortestDriving(list(vans), list(drops))
    if len(vans) ** len(drops) <= 5000: assert got == brute(vans, drops), id
    if len(vans) * len(drops) <= 10**6: assert got == scan(vans, drops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "shortestDriving", "args": [vans, drops]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, van_top, drop_top):
    return [rng.randint(0, van_top) for _ in range(n)], [rng.randint(1, drop_top) for _ in range(m)]


rng = random.Random(101)
for _ in range(1500): case("fuzz", True, *rand(rng, rng.randint(1, 4), rng.randint(1, 5), rng.choice([3, 10, 30]), rng.choice([3, 10, 30])))

tests = [
    case("s1", False, [3, 8], [6, 2, 5], "Van 0 makes all three deliveries: 9 + 8 + 7 kilometres."),
    case("s2", False, [4, 1, 6], [9, 9], "The vans at 1 and 4 make one delivery each, for 1 + 9 and 4 + 9 kilometres."),
    case("s3", False, [0], [7, 7], "The van stands at the depot, so the first delivery takes 7 kilometres. For the second it drives back and out again, 14 kilometres, although it ends where it was."),
    case("h-one", True, [5], [1]),
    case("h-same-places", True, [2, 2, 2], [2, 2, 2, 2]),
    case("h-far-van-unused", True, [1, 1000000], [3, 5, 4, 9, 2]),
    case("h-near-address", True, [10, 50], [50, 10, 50]),
    case("h-growing", True, [6, 3, 9, 1], [2, 4, 6, 8, 10, 12, 14]),
    case("h-shrinking", True, [6, 3, 9, 1], [14, 12, 10, 8, 6, 4, 2]),
    case("h-more-vans", True, [rng.randint(0, 500) for _ in range(200)], [400, 3, 250]),
    case("h-sum-past-32-bits", True, [10**9] * 3, [10**9] * 6),
    case("h-rand-0", True, *rand(rng, 3, 7, 20, 20)),
    case("h-rand-1", True, *rand(rng, 50, 40, 1000, 1000)),
    case("h-rand-2", True, *rand(rng, 20, 800, 10**6, 10**6)),
    case("h-rand-3", True, *rand(rng, 1000, 900, 10**9, 10**9)),
    case("h-large", True, *rand(rng, 22000, 20000, 999, 999)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
