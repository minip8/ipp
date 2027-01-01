"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every subset of the parcels."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(limit, packed, parcels):
    best = 0
    for mask in range(1 << len(parcels)):
        chosen = [w for i, w in enumerate(parcels) if mask >> i & 1]
        if sum(packed) + sum(chosen) <= limit: best = max(best, len(chosen))
    return best


def case(id, hidden, limit, packed, parcels, explanation=None):
    got = mod.Solution().mostParcels(limit, list(packed), list(parcels))
    if len(parcels) <= 12: assert got == brute(limit, packed, parcels), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostParcels", "args": [limit, packed, parcels]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, top):
    packed = [rng.randint(1, top) for _ in range(m)]
    parcels = [rng.randint(1, top) for _ in range(n)]
    return sum(packed) + rng.randint(1, max(1, sum(parcels))), packed, parcels


rng = random.Random(295)
for _ in range(300):
    limit, packed, parcels = rand(rng, rng.randint(0, 7), rng.randint(0, 3), rng.choice([3, 10, 50]))
    case("check", True, max(1, limit - rng.randint(0, 20)), packed, parcels)
tests = [
    case("s1", False, 5000, [1200, 800], [900, 2500, 700, 1300, 600], "3000 grams are left. Three parcels can weigh as little as 2200 together, but four weigh at least 3500."),
    case("s2", False, 1000, [600, 500], [1, 2, 3], "The sack already weighs 1100 grams, which is over the limit."),
    case("s3", False, 50, [], [20, 10, 20, 5], "The sack is empty. 20 + 10 + 20 is exactly 50 grams, which is allowed, and all four weigh 55."),
    case("h-full", True, 700, [300, 400], [1]),
    case("h-nothing-to-add", True, 5000, [10], []),
    case("h-both-empty", True, 1, [], []),
    case("h-one-too-heavy", True, 100, [1], [100]),
    case("h-one-exact", True, 100, [1], [99]),
    case("h-all-fit", True, 10**9, [5], [7, 7, 7, 1]),
    case("h-packed-overflow", True, 10**9, [10**9] * 5, [1, 1]),
    case("h-packed-wraps-32-bit", True, 1000, [2**30 // 2] * 8, [1, 2, 3]),
    case("h-parcels-overflow", True, 10**9, [], [10**9, 10**9, 10**9 - 1, 10**9 - 2]),
]
for i, a in enumerate([(8, 3, 20), (12, 0, 1000), (300, 20, 5), (1000, 50, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
n = 22000
parcels = [rng.randint(1, 99999) for _ in range(n)]
tests.append(case("h-large", True, sum(sorted(parcels)[:n - 500]) + 4321, [4000], parcels))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
