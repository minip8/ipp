"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of headings to remove."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def deepest(parent, gone):
    worst = 0
    for i in range(1, len(parent)):
        if i in gone: continue
        level, v = 0, i
        while v != 0:
            level += v not in gone
            v = parent[v]
        worst = max(worst, level)
    return worst


def brute(parent, k):
    for r in range(len(parent)):
        for gone in combinations(range(1, len(parent)), r):
            if deepest(parent, set(gone)) <= k: return r


def check_input(parent, k):
    n = len(parent)
    assert 1 <= n <= 10**5 and 1 <= k <= 10**5 and parent[0] == -1
    assert all(0 <= p < n for p in parent[1:])
    under = [[] for _ in parent]
    for i in range(1, n): under[parent[i]].append(i)
    seen = [0]
    for v in seen: seen += under[v]
    assert len(seen) == n


def case(id, hidden, parent, k, explanation=None):
    check_input(parent, k)
    got = mod.Solution().fewestRemovals(list(parent), k)
    if len(parent) <= 13: assert got == brute(parent, k), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestRemovals", "args": [parent, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, back):
    """Each item goes under one of the `back` items made before it; then all but item 0 are renumbered."""
    name = [0] + rng.sample(range(1, n), n - 1)
    parent = [-1] * n
    for i in range(1, n): parent[name[i]] = name[rng.randint(max(0, i - back), i - 1)]
    return parent


rng = random.Random(87)
for _ in range(300):
    n = rng.randint(1, 9)
    case("small", True, rand(rng, n, rng.randint(1, 9)), rng.randint(1, 5))
tests = [
    case("s1", False, [-1, 0, 1, 1, 2, 0], 2, "Heading 4 is at level 3, so something has to go. Removing heading 2 moves it to level 2."),
    case("s2", False, [-1, 4, 4, 4, 0, 0, 5], 1, "Headings 1, 2, 3 and 6 are at level 2. Removing 4 moves the first three up, and removing 5 moves up 6."),
    case("s3", False, [-1, 0, 0, 2], 3, "The deepest heading is at level 2, which is allowed."),
    case("h-only-manual", True, [-1], 1),
    case("h-flat", True, [-1] + [0] * 12, 1),
    case("h-chain", True, [-1] + list(range(12)), 4),
    case("h-chain-exact", True, [-1] + list(range(12)), 12),
    case("h-short-branches", True, [-1, 0, 1, 2] + [0] * 9, 1),
    case("h-bottom-fan", True, [-1, 0, 1, 2] + [3] * 8, 2),
    case("h-chain-backwards", True, [-1] + list(range(2, 12)) + [0], 3),
]
for i, (n, back, k) in enumerate([(12, 3, 2), (13, 2, 3), (200, 5, 10), (1000, 1000, 3), (2000, 4, 200)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, back), k))
n = 20000
tests.append(case("h-long-chain", True, [-1] + list(range(2, n)) + [0], 7))
tests.append(case("h-large", True, rand(rng, 9000, 2), 1500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
