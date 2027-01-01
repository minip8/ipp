"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against following the rules literally on sets, counting everything again at every step."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, clashes, k):
    pairs = {frozenset(p) for p in clashes}
    pool, pile = set(range(n)), []
    while pool:
        count = {v: sum(v in p and p <= pool for p in pairs) for v in pool}
        few = [v for v in pool if count[v] < k]
        v = min(few) if few else min(v for v in pool if count[v] == max(count.values()))
        pool.remove(v); pile.append(v)
    reg = {}
    while pile:
        v = pile.pop()
        free = set(range(k)) - {reg[u] for u in reg if frozenset((u, v)) in pairs}
        reg[v] = min(free) if free else -1
    return [reg[v] for v in range(n)]


def solve(n, clashes, k):
    got = mod.Solution().assignRegisters(n, [list(c) for c in clashes], k)
    if n <= 40: assert got == brute(n, clashes, k), (n, clashes, k)
    assert all(got[a] != got[b] or got[a] == -1 for a, b in clashes)
    return got


def case(id, hidden, n, clashes, k, explanation=None):
    assert len({frozenset(c) for c in clashes}) == len(clashes) <= 10000
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "assignRegisters", "args": [n, clashes, k]}], "expected": [solve(n, clashes, k)]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m):
    """Up to m different clashes, in random order."""
    pairs = {tuple(sorted(rng.sample(range(n), 2))) for _ in range(m)}
    out = [list(p) if rng.random() < 0.5 else list(p)[::-1] for p in sorted(pairs)]
    rng.shuffle(out)
    return out


rng = random.Random(12)
full = lambda n: [[a, b] for a in range(n) for b in range(a)]
ring = lambda n: [[i, (i + 1) % n] for i in range(n)]
for _ in range(1500):
    n = rng.randint(2, 9)
    solve(n, rand(rng, n, rng.randint(0, 25)), rng.randint(1, 5))

tests = [
    case("s1", False, 5, [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]], 2,
         "4 and 3 are removed first. Then 0, 1 and 2 have two clashes each, so 0 is next, followed by 1 and 2. Going back: 2 gets 0, 1 gets 1, and 0 finds both taken. 3 then gets 1 and 4 gets 0."),
    case("s2", False, 4, ring(4), 2,
         "All have two clashes, so 0 is removed first, then 1, 2 and 3. Going back: 3 gets 0, 2 gets 1, 1 gets 0. Both variables that clash with 0 are in register 0, so it gets 1."),
    case("s3", False, 3, [], 1, "Nothing clashes, so all three can share the only register."),
    case("h-one", True, 1, [], 3),
    case("h-one-register", True, 6, [[0, 1], [2, 1], [3, 4]], 1),
    case("h-all-clash", True, 7, full(7), 4),
    case("h-all-clash-enough", True, 7, full(7), 7),
    case("h-more-registers", True, 4, full(4), 5000),
    case("h-odd-ring", True, 9, ring(9), 2),
    # Two rings of four that share variable 5: two registers are enough, but the rules do not find that.
    case("h-shared-corner", True, 7, [[0, 3], [0, 5], [1, 3], [1, 5], [2, 4], [2, 5], [4, 6], [5, 6]], 2),
    case("h-hub", True, 12, [[11, i] for i in range(11)], 1),
]
for i, (n, m, k) in enumerate([(8, 14, 2), (15, 45, 3), (30, 90, 4), (40, 300, 6), (40, 700, 8)]):
    tests.append(case(f"h-rand-{i}", True, n, rand(rng, n, m), k))
tests.append(case("h-dense", True, 120, rand(rng, 120, 5000), 12))
tests.append(case("h-large", True, 5000, rand(rng, 5000, 9500), 2))
tests.append(case("h-large-hub", True, 3000, [[0, i] for i in range(1, 3000)], 2))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
