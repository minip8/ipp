"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against playing out every order of rounds and against every allowed set of values."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def play(stamps):
    best, seen, stack = 0, set(), [(tuple(sorted(stamps)), 0)]
    while stack:
        state = stack.pop()
        if state in seen: continue
        seen.add(state)
        table, got = state
        if not table: best = max(best, got)
        for v in set(table):
            stack.append((tuple(s for s in table if abs(s - v) > 1), got + sum(s for s in table if s == v)))
    return best


def sets(stamps):
    values, best = sorted(set(stamps)), 0
    for mask in range(1 << len(values)):
        taken = {v for i, v in enumerate(values) if mask >> i & 1}
        if not any(v + 1 in taken for v in taken): best = max(best, sum(s for s in stamps if s in taken))
    return best


def case(id, hidden, stamps, explanation=None):
    assert 1 <= len(stamps) <= 10**5 and all(1 <= s <= 10**6 for s in stamps), id
    got = mod.Solution().bestWorth(list(stamps))
    distinct = len(set(stamps))
    if distinct <= 8: assert got == play(stamps), id
    if distinct <= 12: assert got == sets(stamps), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestWorth", "args": [stamps]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lo, hi):
    return [rng.randint(lo, hi) for _ in range(n)]


def shuffled(rng, stamps):
    rng.shuffle(stamps)
    return stamps


rng = random.Random(740)
for _ in range(300):
    s = rand(rng, rng.randint(1, 12), 1, rng.randint(1, 8))
    assert mod.Solution().bestWorth(list(s)) == play(s) == sets(s)

tests = [
    case("s1", False, [4, 9, 5, 5, 3, 9, 4, 10], "Both 9s, both 5s and the 3: 18 + 10 + 3."),
    case("s2", False, [3, 2, 4, 3, 2, 4, 3], "The 2s and the 4s give 4 + 8. Naming 3 first would give 9 and empty the table."),
    case("s3", False, [13, 10, 11, 10, 13, 12, 10, 13], "The three 10s and the three 13s: 30 + 39. The 11 is taken away with the 10s and the 12 with the 13s."),
    case("h-one-stamp", True, [1]),
    case("h-all-the-same", True, [6] * 50),
    case("h-two-neighbours-tie", True, [2, 2, 2, 3, 3]),
    case("h-no-neighbours", True, [20, 2, 8, 6, 4, 1000000, 2]),
    case("h-gap-after-pair", True, [5, 6, 8, 9]),
    case("h-ends-of-range", True, [1, 1000000, 2, 999999]),
    case("h-staircase", True, shuffled(rng, list(range(1, 13)))),
    case("h-few-dear-many-cheap", True, shuffled(rng, [99, 101] + [100] * 2 + [98] * 3 + [102])),
]
for i, (n, lo, hi) in enumerate([(30, 1, 12), (200, 1, 100), (1000, 500, 900), (1500, 1, 1000000)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, lo, hi)))
tests.append(case("h-sum-over-32-bits", True, shuffled(rng, [1000000] * 2200 + [999999] * 2100)))
tests.append(case("h-large", True, rand(rng, 12000, 1, 15000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
