"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against repeated passes over the unsorted timetable, and on tiny cases against trying every route."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def passes(n, sailings, source, target, ready):
    at = {source: ready}
    for _ in range(len(sailings) + 1):
        before = dict(at)
        for a, b, d, r in sailings:
            if a in at and at[a] <= d: at[b] = min(at.get(b, r), r)
        if at == before: break
    return at.get(target, -1)


def routes(sailings, source, target, now):
    if source == target: return now
    ends = [routes(sailings, b, target, r) for a, b, d, r in sailings if a == source and d >= now]
    return min((e for e in ends if e >= 0), default=-1)


def case(id, hidden, n, sailings, source, target, ready, explanation=None):
    got = mod.Solution().earliestArrival(n, [list(s) for s in sailings], source, target, ready)
    if len(sailings) <= 1000: assert got == passes(n, sailings, source, target, ready), id
    if len(sailings) <= 9: assert got == routes(sailings, source, target, ready), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "earliestArrival", "args": [n, sailings, source, target, ready]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, span, longest):
    out = []
    for _ in range(m):
        a, b = rng.sample(range(n), 2)
        d = rng.randint(0, span)
        out.append([a, b, d, d + rng.randint(1, longest)])
    return out


rng = random.Random(344)
for _ in range(2000):
    n = rng.randint(2, 5)
    case("tiny", True, n, rand(rng, n, rng.randint(0, 9), 12, 6), rng.randrange(n), rng.randrange(n), rng.randint(0, 4))

m = 4500
chain = [[i, i + 1, 2 * i, 2 * i + 2] for i in range(m)][::-1]
tests = [
    case("s1", False, 4, [[0, 1, 12, 50], [0, 1, 20, 30], [1, 3, 40, 70], [1, 3, 55, 60], [0, 3, 5, 15], [0, 2, 15, 65]], 0, 3, 10,
         "0 to 1 from 20 until 30, then 1 to 3 from 55 until 60. Taking the sailing at 40 instead arrives at 70."),
    case("s2", False, 3, [[0, 1, 5, 30], [1, 2, 30, 45]], 0, 2, 5, "Both changes are just in time: ready at 5 for the sailing at 5, and on island 1 at 30 for the sailing at 30."),
    case("s3", False, 3, [[1, 2, 10, 20], [0, 1, 8, 11]], 0, 2, 0, "The traveller reaches island 1 at 11, and its only sailing left at 10."),
    case("h-already-there", True, 2, [[0, 1, 1, 2], [1, 0, 3, 4]], 1, 1, 7),
    case("h-no-sailings", True, 2, [], 0, 1, 0),
    case("h-wrong-way", True, 2, [[1, 0, 5, 6]], 0, 1, 0),
    case("h-too-late", True, 2, [[0, 1, 5, 6], [0, 1, 7, 100]], 0, 1, 8),
    case("h-late-departure-wins", True, 3, [[0, 1, 0, 100], [0, 1, 90, 95], [1, 2, 96, 99], [1, 2, 100, 200]], 0, 2, 0),
    case("h-more-legs-sooner", True, 5, [[0, 4, 0, 1000], [0, 1, 1, 2], [1, 2, 2, 3], [2, 3, 3, 4], [3, 4, 4, 5]], 0, 4, 0),
    case("h-loop-back", True, 4, [[0, 1, 0, 5], [1, 2, 5, 6], [2, 1, 6, 7], [1, 3, 4, 8], [1, 3, 7, 9]], 0, 3, 0),
    case("h-big-times", True, 3, [[0, 1, 0, 10**9 - 1], [1, 2, 10**9 - 1, 10**9]], 0, 2, 0),
]
for i, (n, k, span, longest) in enumerate([(6, 20, 40, 10), (20, 100, 200, 30), (50, 600, 1000, 80), (150, 1000, 5000, 300)]):
    tests.append(case(f"h-rand-{i}", True, n, rand(rng, n, k, span, longest), 0, n - 1, span // 10))
tests.append(case("h-long-chain", True, m + 1, chain, 0, m, 0))
tests.append(case("h-large", True, 300, rand(rng, 300, 3500, 9000, 900), 0, 299, 50))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
