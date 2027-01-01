"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of bakes."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(flour):
    bakes = [i for i, x in enumerate(flour) if x < 0]
    for k in range(len(bakes) + 1):
        for off in itertools.combinations(bakes, k):
            order = [x for i, x in enumerate(flour) if i not in off] + [flour[i] for i in off]
            if min(itertools.accumulate(order)) >= 0:
                return k


def case(id, hidden, flour, explanation=None):
    assert sum(flour) >= 0 and len(flour) <= 10**5, id
    got = mod.Solution().fewestPutOff(list(flour))
    if len(flour) <= 14: assert got == brute(flour), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestPutOff", "args": [flour]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top):
    """Deliveries and bakes of similar size; the last delivery makes the sum non-negative."""
    flour = [rng.randint(-top, top) for _ in range(n - 1)]
    return flour + [max(0, -sum(flour)) + rng.randint(0, top)]


rng = random.Random(11)
for _ in range(3000):
    small = rand(rng, rng.randint(1, 10), rng.choice([2, 5, 20]))
    assert mod.Solution().fewestPutOff(list(small)) == brute(small), small

tests = [
    case("s1", False, [4, -3, -2, 5, -4, 1], "As planned the store would go to -1. With the bake of 3 put off it holds 4, 2, 7, 3, 4 and finally 1."),
    case("s2", False, [-2, 5, -4, -3, 6], "The first bake has no flour at all, and after the delivery of 5 there is not enough for both 4 and 3. Two bakes put off are enough: 5, 2, 8, then 6 and 2."),
    case("s3", False, [3, -3, 0, 7, -2], "The store holds 3, 0, 0, 7 and 5. It may be empty, so nothing has to be put off."),
    case("h-zero", True, [0]),
    case("h-largest", True, [6, -5, -1, -1, -1, 3]),
    case("h-late-large", True, [2, -1, -2, 50, -50, 1]),
    case("h-current", True, [5, -1, -1, -9, -3, 9]),
    case("h-all-bakes-first", True, [-1, -2, -3, -4, 10]),
    case("h-equal", True, [3, -2, -2, -2, -2, 5]),
    case("h-big", True, [10**9] * 300 + [-10**9] * 400 + [10**9] * 100),
    case("h-big-bakes-first", True, [-10**9] * 300 + [10**9] * 300),
]
for i, (n, top) in enumerate([(12, 6), (14, 30), (200, 10), (1000, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, top)))
# Small bakes first, then growing ones: the largest is always among the newest.
tests.append(case("h-growing", True, [3000] + [-x for x in range(1, 1500)] + [1500 * 1500]))
# Every bake from some point on forces one out, with thousands of candidates left.
n = 18000
tests.append(case("h-large", True, [9 * n] + [-rng.randint(1, 99) for _ in range(n)] + [99 * n]))
tests.append(case("h-large-mixed", True, rand(rng, 15000, 99)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
