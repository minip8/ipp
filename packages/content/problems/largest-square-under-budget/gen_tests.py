"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a direct sum over every square on small grids."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(cost, budget):
    m, n, best = len(cost), len(cost[0]), 0
    for L in range(1, min(m, n) + 1):
        if any(sum(cost[r + i][c + j] for i in range(L) for j in range(L)) <= budget
               for r in range(m - L + 1) for c in range(n - L + 1)):
            best = L
    return best


def case(id, hidden, cost, budget, explanation=None):
    got = mod.Solution().largestSquare([list(r) for r in cost], budget)
    if len(cost) * len(cost[0]) <= 400:
        assert got == brute(cost, budget), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestSquare", "args": [cost, budget]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def grid(rng, m, n, hi):
    return [[rng.randint(0, hi) for _ in range(n)] for _ in range(m)]


rng = random.Random(71)
row = [1, 1, 3, 2, 4, 3, 2]
tests = [
    case("s1", False, [row[:] for _ in range(3)], 4, "The top-left 2 x 2 costs 4; every 3 x 3 costs more."),
    case("s2", False, [[2, 2, 2, 2, 2]] * 5, 1, "Every block costs 2: nothing fits a budget of 1."),
    case("s3", False, [[0, 0], [0, 0]], 0, "Free land: the whole 2 x 2 grid."),
    case("h-single-cell", True, [[5]], 5),
    case("h-one-row", True, [[3, 1, 4, 1, 5]], 1),
    case("h-cheap-corner-far", True, [[9] * 6 for _ in range(5)] + [[9, 9, 9, 9, 0, 0]], 18),
    case("h-exact-budget", True, [[1] * 10 for _ in range(10)], 49),
    case("h-max-budget", True, [[10**4] * 20 for _ in range(20)], 10**9),
]
for i, (m, n, hi, b) in enumerate([(4, 4, 5, 10), (10, 7, 10, 40), (20, 20, 100, 2000), (15, 25, 3, 60)]):
    tests.append(case(f"h-rand-{i}", True, grid(rng, m, n, hi), b))
tests.append(case("h-large", True, grid(rng, 150, 150, 9), 20000))
tests.append(case("h-large-tall", True, grid(rng, 300, 40, 99), 30000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
