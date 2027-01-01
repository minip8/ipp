"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible plan on small cases."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ready, fee, capacity):
    n, best = len(ready), None
    for cuts in range(2 ** (n - 1)):
        edges = [0] + [i + 1 for i in range(n - 1) if cuts >> i & 1] + [n]
        loads = [b - a for a, b in zip(edges, edges[1:])]
        if max(loads) > capacity: continue
        cost = sum(fee + sum(ready[b - 1] - r for r in ready[a:b]) for a, b in zip(edges, edges[1:]))
        key = (cost, [-x for x in loads])
        if best is None or key < best: best = key
    return [-x for x in best[1]]


def case(id, hidden, ready, fee, capacity, explanation=None):
    got = mod.Solution().planLoads(list(ready), fee, capacity)
    if len(ready) <= 12: assert got == brute(ready, fee, capacity), id
    assert sum(got) == len(ready) and max(got) <= capacity
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "planLoads", "args": [ready, fee, capacity]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, gap, pause=0, chance=0.0):
    t, ready = rng.randint(0, gap), []
    for _ in range(n):
        t += rng.randint(0, pause if rng.random() < chance else gap)
        ready.append(t)
    return ready


rng = random.Random(348)
for _ in range(600):  # small cases that are only checked, not stored
    case("check", True, rand(rng, rng.randint(1, 9), rng.randint(0, 6)), rng.randint(0, 15), rng.randint(1, 9))
tests = [
    case("s1", False, [0, 2, 3, 20, 21], 10, 3, "The loads cost 10 + 3 + 1 and 10 + 1 cents, 25 in total. No other plan is cheaper."),
    case("s2", False, [5, 5, 5, 5, 5], 7, 2, "Nobody waits, so only the three fees count. Three loads can be 2 + 2 + 1, 2 + 1 + 2 or 1 + 2 + 2, and the first has the largest early loads."),
    case("s3", False, [0, 5, 6], 9, 2, "Pots 1 and 2 together wait 1 minute: 9 + 9 + 1 = 19 cents. Firing pots 0 and 1 together costs 9 + 5 + 9 = 23."),
    case("h-one", True, [10**9], 10**9, 100),
    case("h-free-firing", True, [1, 1, 2, 3, 3, 3, 4], 0, 3),
    case("h-capacity-one", True, [0, 0, 1, 1, 2], 50, 1),
    case("h-tie-one-or-two", True, [0, 5, 10, 15], 5, 4),
    case("h-tie-later", True, [0, 4, 8, 12, 16, 20, 24], 9, 2),
    case("h-far-apart", True, [0, 10**9], 10**9, 2),
    case("h-long-wait", True, [0] * 99 + [10**9], 10**9, 100),
    case("h-all-at-once", True, [7] * 1000, 3, 64),
]
for i, (n, gap, fee, cap) in enumerate([(10, 5, 8, 4), (12, 9, 30, 12), (12, 3, 9, 3), (200, 20, 300, 10), (1000, 1000, 10**5, 50)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, gap), fee, cap))
tests.append(case("h-bursts", True, rand(rng, 1500, 3, 5000, 0.05), 400, 40))
tests.append(case("h-large", True, rand(rng, 10**4, 1000, 10**6, 0.03), 10**6, 100))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
