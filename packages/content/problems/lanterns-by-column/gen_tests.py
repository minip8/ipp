"""Regenerates tests.json deterministically from the Python reference solution, cross-checked by
sorting the lanterns by column, row and the letters of the way down ("L" sorts before "R")."""
import json, random, importlib.util, pathlib
from itertools import groupby

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(left, right):
    above = {}
    for i, (l, r) in enumerate(zip(left, right)):
        if l != -1: above[l] = (i, "L")
        if r != -1: above[r] = (i, "R")
    keys = []
    for i in range(len(left)):
        way, at = "", i
        while at != 0:
            at, step = above[at]
            way = step + way
        keys.append((way.count("R") - way.count("L"), len(way), way, i))
    return [[k[3] for k in group] for _, group in groupby(sorted(keys), key=lambda k: k[0])]


def check(left, right):
    got = mod.Solution().columns(list(left), list(right))
    assert got == brute(left, right), (left, right)
    return got


def case(id, hidden, left, right, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "columns", "args": [left, right]}], "expected": [check(left, right)]}
    if explanation: t["explanation"] = explanation
    return t


def tree(rng, n, spine="", lean=0.5):
    """First the way `spine` down from the top, then random places up to n lanterns; numbers shuffled."""
    sides, free = [[-1, -1]], []
    at = 0
    for step in spine:
        s = "LR".index(step)
        free.append((at, 1 - s))
        sides[at][s] = len(sides); sides.append([-1, -1]); at = len(sides) - 1
    free += [(at, 0), (at, 1)]
    while len(sides) < n:
        j = rng.randrange(len(free))
        if rng.random() < lean: j = max(j, rng.randrange(len(free)))
        free[j], free[-1] = free[-1], free[j]
        i, s = free.pop()
        sides[i][s] = len(sides); sides.append([-1, -1])
        free += [(len(sides) - 1, 0), (len(sides) - 1, 1)]
    names = [0] + rng.sample(range(1, len(sides)), len(sides) - 1)
    left, right = [-1] * len(sides), [-1] * len(sides)
    for i, (l, r) in enumerate(sides):
        if l != -1: left[names[i]] = names[l]
        if r != -1: right[names[i]] = names[r]
    return left, right


rng = random.Random(55)
for _ in range(500):
    check(*tree(rng, rng.randint(1, 14), rng.choice(["", "LRR", "RLLL", "LRLR"])))
full = [2 * i + 1 if 2 * i + 1 < 63 else -1 for i in range(63)], [2 * i + 2 if 2 * i + 2 < 63 else -1 for i in range(63)]
tests = [
    case("s1", False, [3, 2, -1, 6, -1, -1, -1], [1, 5, -1, 4, -1, -1, -1], "Lanterns 4 and 2 share a spot below 0, and the way to 4 goes left at lantern 0."),
    case("s2", False, [1, -1, -1, -1], [-1, 2, 3, -1], "One string of lanterns: a step left to 1, then right to 2, which hangs below 0, and right again to 3."),
    case("s3", False, [1, -1, -1, -1, -1], [2, 3, -1, 4, -1], "Lanterns 2 and 4 are both one step to the right of 0. Lantern 2 hangs one step below the top and 4 hangs three steps below it."),
    case("h-one", True, [-1], [-1]),
    case("h-left-only", True, *tree(rng, 1, "L" * 30)),
    case("h-right-only", True, *tree(rng, 1, "R" * 30)),
    case("h-zigzag", True, *tree(rng, 1, "LR" * 40)),
    case("h-full", True, *full),
]
for i, (n, spine) in enumerate([(9, ""), (15, "LLRRR"), (40, "RLLLLL"), (200, ""), (600, "LR" * 20), (1000, "R" * 60)]):
    tests.append(case(f"h-rand-{i}", True, *tree(rng, n, spine)))
tests.append(case("h-deep", True, *tree(rng, 1500, "L" * 200 + "R" * 250, 0.9)))
tests.append(case("h-large", True, *tree(rng, 8000, "R" * 40)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")

def depth(left, right):
    row, steps = [0], 0
    while row:
        row = [c for i in row for c in (left[i], right[i]) if c != -1]; steps += 1
    return steps - 1
assert all(depth(*t["calls"][0]["args"]) <= 500 for t in tests)
