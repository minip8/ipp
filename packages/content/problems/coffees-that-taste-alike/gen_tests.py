"""Regenerates tests.json from the Python reference solution, cross-checked against a version with exact fractions. It
also reports which tests a version with floating-point centres gets wrong."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def rounds(coffees, start, number=Fraction):
    """The groups after each round."""
    centres, history = [[number(x) for x in s] for s in start], []
    for _ in range(100):
        history.append([min(range(len(centres)), key=lambda g: (sum((x - y) ** 2 for x, y in zip(c, centres[g])), g)) for c in coffees])
        if len(history) > 1 and history[-1] == history[-2]: return history
        for g in range(len(centres)):
            mine = [c for c, own in zip(coffees, history[-1]) if own == g]
            if mine: centres[g] = [number(sum(xs)) / len(mine) for xs in zip(*mine)]
    raise AssertionError("does not settle")


def case(id, hidden, coffees, start, explanation=None):
    dims = len(coffees[0])
    assert 1 <= len(coffees) <= 300 and 1 <= len(start) <= 10 and 1 <= dims <= 4
    assert all(len(p) == dims and all(0 <= x <= 1000 for x in p) for p in coffees + start), id
    got = mod.Solution().group([list(c) for c in coffees], [list(s) for s in start])
    history = rounds(coffees, start)
    assert got == history[-1] and len(history) <= 40, (id, len(history))
    print(f"{id}: {len(history)} rounds, groups {sorted(set(got))}, float {'ok' if rounds(coffees, start, float)[-1] == got else 'WRONG'}")
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "group", "args": [coffees, start]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, k, dims, high, from_points=True):
    coffees = [[rng.randint(0, high) for _ in range(dims)] for _ in range(n)]
    return coffees, [list(c) for c in rng.sample(coffees, k)] if from_points else [[rng.randint(0, high) for _ in range(dims)] for _ in range(k)]


def tricky(rng, n, k, dims, high):
    """A small case that floating-point centres get wrong."""
    for _ in range(4000):
        a = rand(rng, n, k, dims, high)
        if mod.Solution().group(*a) != rounds(*a, float)[-1]: return a
    raise AssertionError("none found")


rng = random.Random(198)
for _ in range(1500):
    a = rand(rng, rng.randint(1, 9), 1, rng.randint(1, 4), rng.choice([2, 5, 20]))
    b = a[0], [[rng.randint(0, 6) for _ in a[0][0]] for _ in range(rng.randint(1, 5))]
    for c, s in (a, b): assert mod.Solution().group(c, s) == rounds(c, s)[-1]
tests = [
    case("s1", False, [[1, 1], [2, 1], [4, 3], [5, 4], [9, 9]], [[1, 1], [2, 1]], "As in the table: in round 2 the centre of group 1 has moved away, and coffee 1 is now nearer to centre 0."),
    case("s2", False, [[0], [4], [8]], [[2], [6]], "In round 1, score 4 is 2 away from both centres and joins group 0. The centres move to 2 and 8, and nothing changes in round 2."),
    case("s3", False, [[3, 3, 3], [4, 4, 4]], [[3, 3, 3], [900, 0, 0], [3, 3, 3]], "Centres 0 and 2 are at the same place, so group 0 gets both coffees in round 1, and its centre moves to 3.5 for every score. Centre 2 has not moved. In round 2 it is nearer to coffee 0, and after that nothing changes."),
    case("h-one", True, [[5]], [[1000]]),
    case("h-one-group", True, *rand(rng, 20, 1, 3, 50)),
    case("h-all-equal", True, [[7, 7]] * 12, [[7, 8], [8, 7], [7, 6]]),
    case("h-empty-comes-back", True, [[0], [1], [2], [30], [31], [60]], [[0], [200], [1]]),
    case("h-more-groups", True, [[1, 0], [0, 1]], [[9, 9], [0, 0], [1, 0], [0, 1], [5, 5]]),
    case("h-tie-a", True, *tricky(rng, 8, 2, 2, 8)),
    case("h-tie-b", True, *tricky(rng, 12, 3, 2, 8)),
    case("h-tie-c", True, *tricky(rng, 15, 4, 3, 4)),
    case("h-line", True, [[i * 3] for i in range(40)], [[0], [3], [6]]),
    case("h-corners", True, [[0, 0, 0, 0], [1000, 1000, 1000, 1000], [0, 1000, 0, 1000], [1000, 0, 1000, 0], [500, 500, 500, 500]], [[0, 0, 0, 0], [1000, 1000, 1000, 1000]]),
    case("h-far", True, [[0] * 4] * 299 + [[1000] * 4], [[1000] * 4, [999] * 4]),
]
for i, a in enumerate([(30, 3, 2, 20), (80, 5, 3, 10), (150, 8, 4, 6), (200, 6, 1, 1000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
blobs = [[rng.randint(100, 900) for _ in range(4)] for _ in range(10)]
points = [[min(1000, max(0, round(rng.gauss(x, 90)))) for x in rng.choice(blobs)] for _ in range(300)]
tests.append(case("h-large-blobs", True, points, [list(p) for p in points[:10]]))
tests.append(case("h-large", True, *rand(rng, 300, 10, 4, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
