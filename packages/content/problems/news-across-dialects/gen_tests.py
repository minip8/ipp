"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Floyd-Warshall."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(dialect, friends):
    n, far = len(dialect), 10**9
    d = [[0 if i == j else far for j in range(n)] for i in range(n)]
    for a, b in friends:
        if {dialect[a], dialect[b]} != {1, 3}: d[a][b] = d[b][a] = 1
    for k in range(n):
        for i in range(n):
            for j in range(n): d[i][j] = min(d[i][j], d[i][k] + d[k][j])
    return max(x for row in d for x in row if x < far)


def case(id, hidden, dialect, friends, explanation=None):
    n = len(dialect)
    assert 1 <= n <= 600 and set(dialect) <= {1, 2, 3} and len(friends) <= 1800, id
    assert all(0 <= a < n and 0 <= b < n and a != b for a, b in friends), id
    assert len({frozenset(f) for f in friends}) == len(friends), id
    got = mod.Solution().longestRoute(list(dialect), [list(f) for f in friends])
    if n <= 100: assert got == brute(dialect, friends), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestRoute", "args": [dialect, friends]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, reach, weights=(1, 1, 1)):
    """Friends live at most `reach` numbers apart, before the numbers are shuffled."""
    name = list(range(n)); rng.shuffle(name)
    pairs = [(a, b) for a in range(n) for b in range(a + 1, min(n, a + reach + 1))]
    friends = [[name[a], name[b]] if rng.random() < 0.5 else [name[b], name[a]] for a, b in rng.sample(pairs, m)]
    return rng.choices([1, 2, 3], weights, k=n), friends


rng = random.Random(5)
path = lambda n: [[i, i + 1] for i in range(n - 1)]
tests = [
    case("s1", False, [1, 2, 3, 3, 1], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]], "News from person 4 to person 3 goes 4, 0, 1, 2, 3, because 3 and 4 do not understand each other."),
    case("s2", False, [2, 2, 1, 3, 3, 2, 1], [[0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [5, 6], [2, 3]],
         "Persons 2 and 3 do not understand each other, so there are two groups. In the group 0, 1, 2 everybody is one pass apart. In the other, news from 3 to 6 goes 3, 4, 5, 6."),
    case("s3", False, [1, 3, 1], [[0, 1], [1, 2]], "Neither pair of friends understands each other, so no news is passed."),
    case("h-alone", True, [2], []),
    case("h-no-friends", True, [1, 2, 3, 2], []),
    case("h-ring", True, [2] * 9, path(9) + [[8, 0]]),
    case("h-star", True, [2] + [1, 3] * 5, [[0, i] for i in range(1, 11)]),
    case("h-groups", True, [1] * 12, [[0, 1], [0, 2], [0, 3], [1, 2], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [10, 11]]),
    # A search to a furthest person and a second search from there miss the answer in the next two.
    case("h-two-searches-0", True, [2] * 11, [[3, 10], [0, 1], [2, 3], [5, 6], [10, 9], [2, 10], [5, 2], [4, 9], [1, 7], [3, 4], [0, 5], [7, 8], [2, 4], [8, 9]]),
    case("h-two-searches-1", True, [2] * 11, [[2, 3], [5, 6], [0, 1], [5, 2], [4, 10], [8, 3], [8, 9], [7, 10], [8, 4], [0, 5], [1, 8], [6, 7]]),
    case("h-broken-path", True, [1, 1, 2, 3, 1, 2, 3, 3, 3, 2, 1, 3], path(12)),
]
for i, a in enumerate([(8, 12, 7), (20, 30, 19), (40, 70, 5), (80, 130, 4, (1, 3, 1)), (100, 120, 2, (1, 8, 1))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-long-path", True, [1, 2, 3, 2] * 150, path(600)),
    case("h-wide", True, *rand(rng, 600, 1800, 599, (1, 6, 1))),
    case("h-narrow", True, *rand(rng, 600, 1800, 4, (1, 12, 1))),
    case("h-all-pass", True, *rand(rng, 600, 1800, 6, (1, 1, 0))),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
