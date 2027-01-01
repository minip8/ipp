"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against slices of one fully sorted list."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def merged(notebooks):
    return sorted([m, w, i] for w, b in enumerate(notebooks) for i, m in enumerate(b))


def case(id, hidden, notebooks, calls, explanation=None):
    everything = merged(notebooks)
    place = {tuple(s): i + 1 for i, s in enumerate(everything)} | {(): 0}
    assert 1 <= len(notebooks) <= 200 and len(everything) <= 10**5 and 1 <= len(calls) <= 1000, id
    assert all(b == sorted(b) and all(0 <= m <= 10**9 for m in b) for b in notebooks), id
    assert all(tuple(after) in place and 1 <= size <= 100 for after, size in calls), id
    o = mod.SightingPages([list(b) for b in notebooks])
    got = [o.page(list(after), size) for after, size in calls]
    for (after, size), g in zip(calls, got):
        p = place[tuple(after)]
        assert g == everything[p:p + size], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [notebooks], "calls": [{"method": "page", "args": [a, s]} for a, s in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def walk(notebooks, size):
    """The calls of one visitor who reads to the end, with the empty page after it."""
    s = merged(notebooks)
    return [([], size)] + [(s[min(i + size, len(s)) - 1], size) for i in range(0, len(s), size)]


def rand(rng, watchers, total, span):
    books = [[] for _ in range(watchers)]
    for _ in range(total): rng.choice(books).append(rng.randint(0, span))
    return [sorted(b) for b in books]


def jumps(rng, notebooks, n, most):
    s = merged(notebooks)
    return [(rng.choice(s), rng.randint(1, most)) for _ in range(n)]


rng = random.Random(204)
s1 = [[3, 8, 8, 20], [5, 8], [], [1, 20]]
same = [[7] * 4, [7] * 3, [7] * 5]
tests = [
    case("s1", False, s1, [([], 3), ([5, 1, 0], 2), ([8, 0, 2], 3), ([20, 3, 1], 3), ([8, 0, 1], 1)],
         "Minute 8 occurs three times: lines 1 and 2 of watcher 0, then line 1 of watcher 1. Nothing comes after the sighting [20, 3, 1]. The last call goes back to an earlier place."),
    case("s2", False, [[10, 40], [20, 30, 50]], [([], 2), ([], 4), ([20, 1, 0], 2), ([40, 0, 1], 4)],
         "Two visitors start at the beginning, with pages of 2 and of 4. Each reads on from their own last sighting, and only [50, 1, 2] is left for the second one."),
    case("s3", False, [[6], [6], [6]], [([6, 1, 0], 5), ([6, 0, 0], 1)],
         "All three are in the same minute, so they are ordered by watcher. After that of watcher 1 only that of watcher 2 is left."),
    case("h-nothing", True, [[], []], [([], 1), ([], 100)]),
    case("h-one-book", True, [[0, 0, 1, 10**9, 10**9]], walk([[0, 0, 1, 10**9, 10**9]], 2)),
    case("h-same-minute", True, same, walk(same, 1)),
    case("h-same-minute-from-each", True, same, [(s, 4) for s in reversed(merged(same))]),
    case("h-one-after-the-other", True, [[30, 31, 32], [], [20, 21, 22], [10, 11, 12]], walk([[30, 31, 32], [], [20, 21, 22], [10, 11, 12]], 4)),
]
for i, (watchers, total, span, size) in enumerate([(3, 15, 10, 4), (6, 60, 15, 7), (10, 200, 1000, 9), (40, 300, 30, 25)]):
    books = rand(rng, watchers, total, span)
    tests.append(case(f"h-rand-{i}", True, books, walk(books, size) + jumps(rng, books, 20, 12)))
books = rand(rng, 200, 1000, 50)
tests.append(case("h-many-watchers", True, books, jumps(rng, books, 200, 5)))
books = rand(rng, 20, 12000, 9000)
tests.append(case("h-large", True, books, jumps(rng, books, 600, 4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
