"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Floyd-Warshall and, on tiny networks, against every tour that repeats no hut."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def floyd(n, runs):
    far = float("inf")
    d = [[far] * n for _ in range(n)]
    for a, b, w in runs: d[a][b] = min(d[a][b], w)
    for k in range(n):
        for i in range(n):
            if d[i][k] < far:
                for j in range(n): d[i][j] = min(d[i][j], d[i][k] + d[k][j])
    return [0 if d[i][i] == far else d[i][i] for i in range(n)]


def every_tour(n, runs):
    out = []
    for home in range(n):
        found, stack = [], [(home, 0, frozenset())]
        while stack:
            at, time, seen = stack.pop()
            for a, b, w in runs:
                if a != at: continue
                if b == home: found.append(time + w)
                elif b not in seen: stack.append((b, time + w, seen | {b}))
        out.append(min(found, default=0))
    return out


def case(id, hidden, n, runs, explanation=None):
    assert 1 <= n <= 250 and len(runs) <= 1500, id
    assert all(0 <= a < n and 0 <= b < n and 1 <= w <= 10**6 for a, b, w in runs), id
    got = mod.Solution().shortestTours(n, [list(r) for r in runs])
    if n <= 120: assert got == floyd(n, runs), id
    if n <= 6 and len(runs) <= 15: assert got == every_tour(n, runs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "shortestTours", "args": [n, runs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, longest):
    return [[rng.randrange(n), rng.randrange(n), rng.randint(1, longest)] for _ in range(m)]


def ring(rng, n, longest):
    names = rng.sample(range(n), n)
    return [[names[i], names[(i + 1) % n], rng.randint(1, longest)] for i in range(n)]


rng = random.Random(250)
for _ in range(400):
    n = rng.randint(1, 6)
    runs = rand(rng, n, rng.randint(0, 12), 9)
    assert mod.Solution().shortestTours(n, runs) == floyd(n, runs) == every_tour(n, runs)

tests = [
    case("s1", False, 5, [[0, 1, 12], [1, 2, 7], [2, 0, 9], [1, 0, 20], [3, 2, 4], [4, 4, 15]],
         "12 + 7 + 9 for the huts 0, 1 and 2; hut 3 can be left but not reached; hut 4 has a run to itself."),
    case("s2", False, 4, [[0, 1, 5], [1, 0, 5], [1, 2, 3], [2, 1, 3], [2, 3, 10], [3, 0, 1]],
         "Hut 0 goes to 1 and back (5 + 5). Huts 1 and 2 use the two runs between them (3 + 3). Hut 3 has to go all the way round: 1 + 5 + 3 + 10."),
    case("s3", False, 2, [[0, 1, 4], [0, 1, 2], [1, 0, 3], [0, 0, 9]],
         "The quicker of the two runs from 0 to 1 and the run back take 2 + 3, less than the 9 minutes of the run from 0 to itself."),
    case("h-no-runs", True, 3, []),
    case("h-one-hut", True, 1, [[0, 0, 8], [0, 0, 1000000], [0, 0, 7]]),
    case("h-no-way-back", True, 6, [[a, b, 1] for a in range(6) for b in range(a + 1, 6)]),
    case("h-tour-not-through-start", True, 5, [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 1, 1], [3, 4, 1]]),
    case("h-separate-areas", True, 7, [[0, 1, 2], [1, 0, 2], [2, 3, 5], [3, 4, 5], [4, 2, 5], [5, 6, 1]]),
    case("h-more-runs-less-time", True, 5, [[0, 4, 50], [4, 0, 50], [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1]]),
]
for i, (n, m, longest) in enumerate([(6, 15, 20), (30, 50, 100), (60, 150, 10), (120, 300, 1000000), (120, 1500, 50)]):
    tests.append(case(f"h-rand-{i}", True, n, rand(rng, n, m, longest)))
tests.append(case("h-long-ring", True, 250, ring(rng, 250, 10**6)[::-1]))
tests.append(case("h-ring-with-shortcuts", True, 250, ring(rng, 250, 20) + rand(rng, 250, 1250, 10**4)))
tests.append(case("h-large", True, 250, rand(rng, 250, 1500, 10**6)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
