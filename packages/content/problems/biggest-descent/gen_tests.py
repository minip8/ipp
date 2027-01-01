"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every pair of posts of each stage (small cases) or one scan per stage (the others)."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def pairs(heights, stages):
    return [max(heights[i] - heights[j] for i in range(a, b + 1) for j in range(i, b + 1)) for a, b in stages]


def scan(heights, a, b):
    top = best = 0
    for h in heights[a:b + 1]:
        top = max(top, h)
        best = max(best, top - h)
    return best


def case(id, hidden, heights, stages, explanation=None):
    got = mod.Solution().descents(list(heights), [list(s) for s in stages])
    if len(heights) <= 60: assert got == pairs(heights, stages), id
    for q in range(0, len(stages), max(1, len(stages) // 300)):
        assert got[q] == scan(heights, *stages[q]), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "descents", "args": [heights, stages]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def every(n):
    return [[a, b] for a in range(n) for b in range(a, n)]


def some(rng, n, q, shortest=1):
    out = []
    for _ in range(q):
        size = rng.randint(shortest, n)
        a = rng.randint(0, n - size)
        out.append([a, a + size - 1])
    return out


rng = random.Random(11)
tests = [
    case("s1", False, [500, 620, 580, 610, 540, 700], [[0, 5], [2, 5], [0, 1]], "620 - 540, then 610 - 540, and the last stage only climbs."),
    case("s2", False, [30, 90, 10, 60, 20], [[0, 4], [2, 4], [2, 2]],
         "From 90 down to 10; from 60 down to 20; a stage of a single post loses no height."),
    case("s3", False, [5, 1, 5, 9, 9], [[0, 4], [1, 4]], "From 5 down to 1. Without post 0 the trail never goes down: the 9s come after the 1."),
    case("h-one", True, [7], [[0, 0], [0, 0]]),
    case("h-down", True, [10**9, 10**8, 5, 0], every(4)),
    case("h-up", True, list(range(0, 90, 10)), every(9)),
    case("h-flat", True, [4] * 6, every(6)),
]
for i, (n, top) in enumerate([(5, 3), (8, 9), (13, 20), (17, 10**9), (33, 50)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], every(n)))
tests.append(case("h-mid", True, [rng.randint(0, 999) for _ in range(600)], some(rng, 600, 400)))
# Climbing overall, so that the best drop is local and depends on the exact ends of the stage.
n = 17000
tests.append(case("h-large", True, [max(0, i // 2 + rng.randint(-400, 400)) for i in range(n)], some(rng, n, 5500, 9000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
