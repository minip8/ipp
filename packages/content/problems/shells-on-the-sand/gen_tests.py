"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every order of the shells."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(kinds, points):
    best = 0
    for order in itertools.permutations(range(len(kinds))):
        seen, score = set(), 0
        for i in order:
            seen.add(kinds[i])
            score += points[i] * len(seen)
        best = max(best, score)
    return best


def case(id, hidden, kinds, points, explanation=None):
    assert 1 <= len(kinds) == len(points) <= 10**5
    assert all(1 <= k <= 10**9 for k in kinds) and all(1 <= p <= 10**4 for p in points)
    got = mod.Solution().bestScore(list(kinds), list(points))
    if len(kinds) <= 7: assert got == brute(kinds, points), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestScore", "args": [kinds, points]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, kinds, top):
    names = [rng.randint(1, 10**9) for _ in range(kinds)]
    return [rng.choice(names) for _ in range(n)], [rng.randint(1, top) for _ in range(n)]


rng = random.Random(498)
for _ in range(400):
    n = rng.randint(1, 6)
    case("small", True, *rand(rng, n, rng.randint(1, n), rng.choice([3, 20])))
tests = [
    case("s1", False, [4, 9, 4, 7], [5, 2, 1, 6], "1 * 1 + 2 * 2 + 6 * 3 + 5 * 3, as in the table."),
    case("s2", False, [1, 1, 2], [1, 2, 3], "The order 0, 2, 1 scores 1 * 1 + 3 * 2 + 2 * 2 = 11."),
    case("s3", False, [6, 6, 6], [3, 8, 1], "There is only ever one kind on the sand, so every order scores 3 + 8 + 1."),
    case("h-one", True, [10**9], [10**4]),
    case("h-all-different", True, [5, 3, 8, 1, 9, 2], [7, 2, 9, 4, 4, 1]),
    case("h-dear-kind", True, [1, 1, 1, 2, 3], [100, 90, 80, 1, 2]),
    case("h-equal-points", True, [1, 2, 1, 2, 3, 3, 3], [5] * 7),
    case("h-cheapest-last", True, [2, 2, 2, 7, 7, 7], [9, 6, 3, 8, 5, 4]),
]
for i, (n, kinds, top) in enumerate([(7, 3, 30), (7, 4, 10), (60, 8, 100), (900, 200, 10**4), (1500, 5, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, kinds, top)))
tests.append(case("h-big-score", True, [i % 2000 + 1 for i in range(4000)], [10**4] * 4000))
tests.append(case("h-large", True, *rand(rng, 8000, 6500, 10**4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
