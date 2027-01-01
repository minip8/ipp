"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking up from every unit for every possible split."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(parent, staff):
    def chain(i):
        up = {i}
        while parent[i] != -1: i = parent[i]; up.add(i)
        return up
    chains = [chain(i) for i in range(len(parent))]
    return min(abs(sum(s if cut in chains[i] else -s for i, s in enumerate(staff))) for cut in range(1, len(parent)))


def solve(parent, staff):
    got = mod.Solution().closestSplit(list(parent), list(staff))
    if len(parent) <= 200: assert got == brute(parent, staff), (parent, staff)
    return got


def case(id, hidden, parent, staff, explanation=None, want=None):
    got = solve(parent, staff)
    assert want is None or got == want, (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "closestSplit", "args": [parent, staff]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, reach, most, shuffled=True):
    """Each unit reports to one of the `reach` units made before it: 1 gives a chain, n a shallow tree."""
    name = [0] + (rng.sample(range(1, n), n - 1) if shuffled else list(range(1, n)))
    parent = [-1] * n
    for i in range(1, n): parent[name[i]] = name[rng.randint(max(0, i - reach), i - 1)]
    return parent, [rng.randint(1, most) for _ in range(n)]


rng = random.Random(23)
for _ in range(1000):
    n = rng.randint(2, 9); solve(*rand(rng, n, rng.randint(1, n), 9))
tests = [
    case("s1", False, [-1, 3, 0, 0, 3], [4, 6, 5, 2, 1], "Unit 3 leaves with units 1 and 4: 2 + 6 + 1 = 9 people, and 4 + 5 = 9 stay.", want=0),
    case("s2", False, [-1, 0], [3, 10], "The only split: 10 people leave and 3 stay.", want=7),
    case("s3", False, [-1, 0, 0, 0], [1, 4, 4, 4], "One of the three units leaves with 4 people and 9 stay. Two of them cannot leave together.", want=5),
    case("h-head-office-is-large", True, [-1, 0, 1, 1], [100, 1, 1, 1], want=97),
    case("h-over-32-bits", True, [-1, 0, 1, 2, 3, 4], [10**9] * 5 + [1]),
    case("h-wraps-to-zero", True, [-1] + [0] * 8, [2**29 - 1, 1] + [2**29] * 7),
    case("h-chain-up-in-numbers", True, [-1, 2, 3, 4, 5, 0], [1, 2, 3, 4, 5, 6]),
    case("h-star", True, [-1] + [0] * 19, list(range(1, 21))),
]
for i, (n, reach, most) in enumerate([(10, 3, 10), (50, 50, 20), (150, 4, 1000), (200, 200, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, reach, most)))
tests += [
    case("h-large-chain", True, *rand(rng, 9000, 1, 99)),
    case("h-large-deep", True, *rand(rng, 6000, 3, 999, shuffled=False)),
    case("h-large-bushy", True, *rand(rng, 4000, 4000, 10**9)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
