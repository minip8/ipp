"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of streets, smallest first."""
import itertools, json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, streets, a, b, hub):
    for k in range(len(streets) + 1):
        for dug in itertools.combinations(streets, k):
            group = list(range(n))
            for u, v in dug:
                group = [group[u] if g == group[v] else g for g in group]
            if group[a] == group[b] == group[hub]: return k
    return -1


def case(id, hidden, n, streets, a, b, hub, explanation=None):
    assert len({frozenset(s) for s in streets}) == len(streets) and all(u != v for u, v in streets), id
    args = [n, streets, a, b, hub]
    got = mod.Solution().fewestStreets(*args)
    if len(streets) <= 12: assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestStreets", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, reach):
    """`m` tries at a street between crossings whose numbers differ by at most `reach`."""
    s = set()
    for _ in range(m):
        u = rng.randrange(n); v = min(n - 1, u + rng.randint(1, reach))
        if u != v: s.add((u, v))
    s = [list(p) if rng.random() < 0.5 else [p[1], p[0]] for p in sorted(s)]
    rng.shuffle(s)
    return s


rng = random.Random(13)
for _ in range(2500):
    n = rng.randint(1, 7)
    a = n, rand(rng, n, rng.randint(0, 9), n), rng.randrange(n), rng.randrange(n), rng.randrange(n)
    assert mod.Solution().fewestStreets(*a) == brute(*a), a

# Each building has its own way of `own` streets; the shared way is `lead + shared` long.
def fork(own, lead, shared):
    streets, last = [], [2]
    def way(u, v, k):
        for _ in range(k - 1):
            last[0] += 1; streets.append([u, last[0]]); u = last[0]
        streets.append([u, v])
    last[0] += 1; meet = last[0]
    way(0, 2, own); way(1, 2, own); way(0, meet, lead); way(1, meet, lead); way(meet, 2, shared)
    return last[0] + 1, streets, 0, 1, 2


def renamed(rng, n, streets, a, b, hub):
    p = list(range(n)); rng.shuffle(p)
    s = [[p[u], p[v]] for u, v in streets]; rng.shuffle(s)
    return n, s, p[a], p[b], p[hub]


grid = [[r * 50 + c, r * 50 + c + 1] for r in range(50) for c in range(49)] + [[r * 50 + c, r * 50 + c + 50] for r in range(49) for c in range(50)]
tests = [
    case("s1", False, 7, [[0, 2], [2, 6], [1, 3], [3, 6], [0, 4], [1, 4], [4, 5], [5, 6]], 0, 1, 6, "Two separate cables of two streets each, or two cables of three streets that have two in common: four either way."),
    case("s2", False, 5, [[0, 1], [1, 2], [2, 3], [0, 4]], 0, 2, 3, "The cable from 0 has to pass crossing 2, so the other building's street 2-3 is dug up already: three streets in total."),
    case("s3", False, 4, [[0, 1], [2, 3]], 0, 2, 1, "No street leads from the part of town with 2 and 3 to the hub."),
    case("h-all-same", True, 1, [], 0, 0, 0),
    case("h-same-building", True, 4, [[0, 1], [1, 2], [2, 3], [3, 0]], 1, 1, 3),
    case("h-at-the-hub", True, 5, [[0, 1], [1, 2], [2, 3], [3, 4]], 4, 0, 0),
    case("h-hub-between", True, 5, [[0, 1], [1, 2], [2, 3], [3, 4]], 0, 4, 2),
    case("h-only-a-cut-off", True, 4, [[1, 2], [2, 3]], 0, 1, 3),
    case("h-hub-cut-off", True, 4, [[0, 1], [1, 2]], 0, 1, 3),
    case("h-longer-ways-pay", True, *renamed(rng, *fork(5, 1, 5))),
    case("h-longer-ways-pay-2", True, *renamed(rng, *fork(1000, 200, 900))),
    case("h-own-ways-pay", True, *renamed(rng, *fork(1000, 600, 900))),
]
for i, (n, m, reach) in enumerate([(12, 14, 4), (60, 90, 8), (400, 700, 12)]):
    tests.append(case(f"h-rand-{i}", True, *renamed(rng, n, rand(rng, n, m, reach), *rng.sample(range(n), 3))))
tests += [
    case("h-large-grid", True, *renamed(rng, 2500, grid, 0, 49, 2475)),
    case("h-large-path", True, *renamed(rng, 3000, [[i, i + 1] for i in range(2999)], 0, 1500, 2999)),
    case("h-large", True, *renamed(rng, 10**4, rand(rng, 10**4, 14000, 40), 0, 5000, 9990)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests:
    s = time.time(); mod.Solution().fewestStreets(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
