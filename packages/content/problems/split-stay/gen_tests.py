"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every night to move."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(free, first, last):
    s = [set(f) for f in free]
    return [[a, b] for a in range(len(s)) for b in range(len(s)) if a != b and any(
        all(d in s[a] for d in range(first, k + 1)) and all(d in s[b] for d in range(k + 1, last + 1))
        for k in range(first, last))]


def case(id, hidden, free, first, last, explanation=None):
    got = mod.Solution().splitStays([list(f) for f in free], first, last)
    if len(free) <= 30: assert got == brute(free, first, last), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "splitStays", "args": [free, first, last]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, homes, first, last, p):
    free = []
    for _ in range(homes):
        cut = rng.randint(first, last)
        run = range(first, cut + 1) if rng.random() < 0.5 else range(cut, last + 1)
        f = [d for d in range(max(0, first - 2), last + 3) if d in run or rng.random() < p]
        f += rng.choices(f, k=2) if f else []
        rng.shuffle(f); free.append(f)
    return free


rng = random.Random(3)
tests = [
    case("s1", False, [[4, 1, 2], [3, 4, 5], [5, 2, 3, 4]], 2, 5, "Home 0 covers only night 2 at the start; homes 1 and 2 are both free from night 3 to night 5."),
    case("s2", False, [[1, 2, 3], [1, 2, 3], []], 1, 3, "Both homes are free all along, so they work in either order."),
    case("s3", False, [[1, 2], [4, 5]], 1, 5, "Nobody is free on night 3."),
    case("h-one-home", True, [[1, 2, 3]], 1, 3),
    case("h-two-nights", True, [[10], [11], [10, 11]], 10, 11),
    case("h-zero", True, [[0], [1, 2]], 0, 2),
    case("h-far", True, [[10**9 - 2, 10**9 - 1], [10**9], [0]], 10**9 - 2, 10**9),
    case("h-repeats", True, [[5, 5, 5, 6], [7, 7, 8, 7]], 5, 8),
]
for i, (h, a, b, p) in enumerate([(6, 3, 7, 0.3), (12, 0, 10, 0.5), (25, 100, 120, 0.2), (30, 1, 30, 0.8), (30, 50, 53, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, h, a, b, p), a, b))
tests.append(case("h-large", True, rand(rng, 100, 200, 300, 0.1), 200, 300))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
