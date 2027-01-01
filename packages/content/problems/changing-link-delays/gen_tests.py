"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Floyd-Warshall on the delays at the time of each query."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, links, ops):
    now, out = [list(l) for l in links], []
    for name, *args in ops:
        if name == "setDelay":
            now[args[0]][2] = args[1]; out.append(None); continue
        d = [[0 if i == j else 10**12 for j in range(n)] for i in range(n)]
        for a, b, w in now: d[a][b] = min(d[a][b], w)
        for k in range(n):
            for i in range(n):
                for j in range(n): d[i][j] = min(d[i][j], d[i][k] + d[k][j])
        out.append([x if x < 10**12 else -1 for x in d[args[0]]])
    return out


def case(id, hidden, n, links, ops, explanation=None):
    o = mod.RelayNetwork(n, [list(l) for l in links])
    got = [getattr(o, name)(*args) for name, *args in ops]
    if n <= 30: assert got == brute(n, links, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [n, links], "calls": [{"method": name, "args": args} for name, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, sets, queries, top):
    links = [[rng.randrange(n), rng.randrange(n), rng.randint(1, top)] for _ in range(m)]
    ops = [(S, rng.randrange(m), rng.randint(1, top)) for _ in range(sets)] + [(A, rng.randrange(n)) for _ in range(queries)]
    rng.shuffle(ops)
    return n, links, ops


S, A = "setDelay", "arrivals"
rng = random.Random(12)
# Cities in a row with direct links that are always a little slower than going through every city between.
# The farthest city comes first in each list, so a search that takes cities in the order found redoes much work.
chain = [[i, j, 3 * (j - i) + (j - i - 1)] for i in range(40) for j in range(39, i, -1)]
tests = [
    case("s1", False, 4, [[0, 1, 5], [1, 2, 4], [0, 2, 12]], [(A, 0), (S, 1, 9), (A, 0), (A, 1), (S, 0, 2), (A, 0)],
         "First city 2 is reached at 5 + 4 = 9. When link 1 takes 9, the direct link (12) beats 5 + 9 = 14. When link 0 takes 2, the way through city 1 is best again: 2 + 9 = 11. No link leads to city 3."),
    case("s2", False, 2, [[0, 1, 8], [0, 1, 6], [1, 1, 1]], [(A, 0), (S, 1, 10), (A, 0), (A, 1)],
         "Two links go from city 0 to city 1. Link 1 is the faster one until it is set to 10; then link 0 is. No link leads back to city 0."),
    case("s3", False, 3, [[0, 1, 1], [1, 2, 1], [2, 0, 1]], [(A, 2), (S, 0, 1000000), (A, 2), (A, 1)],
         "From city 2 the stream goes through city 0 to city 1. Link 0 is the only way into city 1, so its new delay counts in full, but it plays no part for a stream from city 1."),
    case("h-one-city", True, 1, [], [(A, 0), (A, 0)]),
    case("h-self-link", True, 1, [[0, 0, 5]], [(A, 0), (S, 0, 1), (A, 0)]),
    case("h-no-links", True, 3, [], [(A, 1)]),
    case("h-more-links-but-faster", True, 5, [[0, 4, 100], [0, 1, 10], [1, 2, 10], [2, 3, 10], [3, 4, 10]], [(A, 0), (S, 3, 75), (A, 0), (S, 3, 70), (A, 0), (S, 0, 1), (A, 0)]),
    case("h-set-twice", True, 3, [[0, 1, 3], [1, 2, 3]], [(S, 0, 9), (S, 0, 4), (S, 1, 1), (A, 0), (S, 1, 1), (A, 0), (S, 0, 3), (A, 0)]),
    case("h-unused-then-used", True, 4, [[0, 1, 1], [1, 3, 1], [0, 2, 5], [2, 3, 5]], [(A, 0), (S, 3, 1), (A, 0), (S, 2, 1), (A, 0), (S, 1, 50), (A, 0), (S, 2, 48), (A, 0)]),
    case("h-dense-row", True, 40, chain, [(A, 0), (S, 39, 1), (A, 0), (A, 20), (A, 39)]),
    case("h-long-row", True, 500, [[i, i + 1, 10**6] for i in range(499)], [(A, 0), (S, 250, 1), (A, 0), (A, 498)]),
]
for i, a in enumerate([(5, 9, 10, 10, 9), (8, 14, 20, 15, 30), (15, 60, 40, 15, 20), (25, 60, 60, 12, 10**6), (30, 200, 60, 8, 1000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 500, 4000, 500, 25, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
