"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against finding the pot of every plant in every range."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(plants, ranges):
    spare = []
    for r, pots in enumerate(ranges):
        if all(any(pot >= p for pot in pots) for p in plants):
            spare.append((sum(min(pot for pot in pots if pot >= p) - p for p in plants), r))
    return min(spare)[1] if spare else -1


def case(id, hidden, plants, ranges, explanation=None):
    got = mod.Solution().bestRange(list(plants), [list(r) for r in ranges])
    if len(plants) * sum(map(len, ranges)) <= 10**6: assert got == brute(plants, ranges), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestRange", "args": [plants, ranges]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, k, top):
    return [rng.randint(1, top) for _ in range(n)], [[rng.randint(top // 2, top + top // 5) for _ in range(rng.randint(1, k))] for _ in range(m)]


rng = random.Random(47)
for _ in range(500): case("check", True, *rand(rng, rng.randint(1, 6), rng.randint(1, 5), 4, rng.choice([5, 12, 40])))

tests = [
    case("s1", False, [300, 800, 500], [[1000, 500], [400, 600, 700], [900, 350, 600]], "Range 0 leaves 400 to spare, range 1 has no pot for 800, and range 2 leaves 250."),
    case("s2", False, [250, 400], [[300, 350], [399]], "Neither range has a pot for the plant that needs 400."),
    case("s3", False, [10, 20], [[30], [25, 15], [20, 20]], "The spare room is 20 + 10 = 30, then 5 + 5 = 10, then 10 + 0 = 10. Ranges 1 and 2 are equally good."),
    case("h-single", True, [1], [[1]]),
    case("h-exact-fit", True, [5, 9, 14], [[15, 10, 6], [14, 9, 5], [14, 9, 6]]),
    case("h-one-too-big", True, [5, 9, 14], [[13, 9, 5], [100]]),
    case("h-unused-sizes", True, [50, 60], [[1, 2, 3, 70, 900], [70, 65, 4, 4, 65]]),
    case("h-past-32-bits", True, [1] * 9, [[10**9], [10**9 - 1], [10**9]]),
    case("h-wraps-32-bits", True, [1] * 5, [[858993460], [900000], [999999999, 1000000]]),
    case("h-last-wins", True, [100] * 20, [[200 - i] for i in range(60)]),
]
for i, (n, m, k, top) in enumerate([(8, 6, 4, 30), (30, 25, 6, 100), (200, 100, 20, 10**9), (1000, 30, 30, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, m, k, top)))
plants = [rng.randint(1, 990) for _ in range(7000)]
tests.append(case("h-one-long-range", True, plants, [[1000], [rng.randint(1, 1000) for _ in range(5000)] + [1000]]))
plants = [rng.randint(1, 90) for _ in range(21000)]
ranges = [[rng.randint(91, 99), rng.randint(30, 70)] for _ in range(9500)]
tests.append(case("h-many-ranges", True, plants, ranges + [[45, 90], [90, 45]]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
