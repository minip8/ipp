"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every subset of the bundles."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ITEMS = ["tent", "stove", "lamp", "rope", "map", "compass", "axe", "tarp", "mat", "flask", "boots", "poles",
         "knife", "filter", "sled", "helmet", "radio", "kettle", "cooler", "hammock", "shovel", "whistle"]


def brute(prices, bundles, needed):
    totals = [sum(prices[i] for i in pick)
              for size in range(len(prices) + 1) for pick in combinations(range(len(prices)), size)
              if set(needed) <= {item for i in pick for item in bundles[i]}]
    return min(totals, default=-1)


def case(id, hidden, prices, bundles, needed, explanation=None):
    got = mod.Solution().cheapestRental(list(prices), [list(b) for b in bundles], list(needed))
    if len(prices) <= 12: assert got == brute(prices, bundles, needed), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "cheapestRental", "args": [prices, bundles, needed]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, kinds, k, size, top):
    bundles = [rng.sample(ITEMS[:kinds], rng.randint(1, size)) for _ in range(n)]
    return [rng.randint(1, top) * len(b) + rng.randint(0, top) for b in bundles], bundles, rng.sample(ITEMS[:kinds], k)


rng = random.Random(141)
for _ in range(1500):
    kinds = rng.randint(2, 6)
    a = rand(rng, rng.randint(1, 7), kinds, rng.randint(0, kinds), min(3, kinds), rng.choice([2, 10]))
    assert mod.Solution().cheapestRental(*a) == brute(*a), a

T = ITEMS[:12]
tests = [
    case("s1", False, [9, 7, 12, 5], [["tent"], ["stove", "lamp"], ["tent", "stove", "rope"], ["lamp"]], ["tent", "stove", "lamp"],
         "9 + 7 = 16 for the first two bundles. The last two also contain everything needed, but cost 17."),
    case("s2", False, [4, 4, 10], [["map"], ["rope"], ["map", "rope", "axe", "tarp"]], ["rope", "axe"],
         "Only the last bundle has an axe, and it has a rope too. Its other items do no harm."),
    case("s3", False, [3, 2], [["tent", "lamp"], ["stove"]], ["tent", "flask"], "No bundle contains a flask."),
    case("h-none-needed", True, [3], [["tent"]], []),
    case("h-same-contents", True, [8, 3, 5, 9], [["tent", "lamp"], ["lamp", "tent"], ["tent", "lamp"], ["map"]], ["lamp", "map", "tent"]),
    case("h-cheap-start-is-wrong", True, [1, 10, 10, 11], [["tent"], ["stove", "tent"], ["lamp", "tent"], ["tent", "stove", "lamp"]], ["tent", "stove", "lamp"]),
    case("h-good-deal-is-wrong", True, [6, 7, 7, 4, 4], [["tent", "stove", "lamp", "rope"], ["tent", "stove", "map"], ["lamp", "rope", "axe"], ["map"], ["axe"]],
         ["tent", "stove", "lamp", "rope", "map", "axe"]),
    case("h-overlap", True, [5, 5, 5, 16], [["tent", "stove"], ["stove", "lamp"], ["lamp", "tent"], ["tent", "stove", "lamp"]], ["tent", "stove", "lamp"]),
]
for i, a in enumerate([(8, 6, 4, 3, 10), (12, 8, 6, 3, 20), (12, 10, 7, 4, 1000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-singles-dear", True, [10**6] * 12, [[t] for t in T], T),
    case("h-one-missing", True, *(lambda p, b, _: (p, b, T[:11] + ["whistle"]))(*rand(rng, 100, 12, 0, 3, 100))),
    case("h-large-pairs", True, *rand(rng, 100, 12, 12, 2, 1000)),
    case("h-large-small-bundles", True, *rand(rng, 100, 16, 12, 4, 50000)),
    case("h-large-wide-bundles", True, *rand(rng, 100, 22, 12, 9, 50000)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
