"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every ring as a corner with every two others as its neighbours."""
import json, random, importlib.util, math, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(rings):
    there, best = {tuple(r) for r in rings}, 0
    for ax, ay in there:
        for bx, by in there:
            for cx, cy in there:
                if (ax, ay) in ((bx, by), (cx, cy)): continue
                if (bx - ax) * (cx - ax) + (by - ay) * (cy - ay) == 0 and (bx + cx - ax, by + cy - ay) in there:
                    squared = ((bx - ax) ** 2 + (by - ay) ** 2) * ((cx - ax) ** 2 + (cy - ay) ** 2)
                    assert math.isqrt(squared) ** 2 == squared
                    best = max(best, math.isqrt(squared))
    return best


def case(id, hidden, rings, explanation=None):
    rings = [list(r) for r in rings]
    assert len({tuple(r) for r in rings}) == len(rings) <= 500, id
    got = mod.Solution().largestCanvas([list(r) for r in rings])
    if len(rings) <= 100: assert got == brute(rings), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestCanvas", "args": [rings]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def scatter(rng, n, w, h):
    cells = rng.sample(range(w * h), n)
    return [[c % w - w // 2, c // w - h // 2] for c in cells]


rng = random.Random(330)
for i in range(300):  # not written out
    case("check", True, scatter(rng, rng.randint(1, 14), 6, 6))

circle = [(x, y) for x in range(-325, 326) for y in range(-325, 326) if x * x + y * y == 325 ** 2]
wide = [(x, y) for x in range(-1105, 1106) for y in [math.isqrt(1105 ** 2 - x * x)] if x * x + y * y == 1105 ** 2]
wide = sorted({(x, s * y) for x, y in wide for s in (1, -1)})
tests = [
    case("s1", False, [[0, 2], [1, 0], [5, 2], [4, 4], [0, 0], [1, 2]], "The canvas on the first four rings has area 10. The one with sides 1 and 2 is smaller."),
    case("s2", False, [[0, 0], [4, 1], [6, 4], [2, 3], [9, 9]], "The first four rings are the corners of a parallelogram, but its angles are not right angles."),
    case("s3", False, [[3, 0], [0, 3], [-3, 0], [0, -3], [-10, 7], [10, 7], [10, 8], [-10, 8]],
         "The long canvas at the top is 20 by 1. The one around the origin is a square of area 18."),
    case("h-one", True, [[5, 5]]),
    case("h-three", True, [[0, 0], [0, 1], [1, 0]]),
    case("h-line", True, [[i, 2 * i] for i in range(-10, 11)]),
    case("h-thin", True, [[-10, 0], [10, 0], [-10, 1], [10, 1], [3, 20], [8, 20], [3, 25], [8, 25]]),
    case("h-half-middles", True, [[0, 0], [3, 0], [3, 2], [1, 2], [0, 1], [2, 3]]),
    case("h-corners", True, [[-10**6, -10**6], [10**6, 10**6], [10**6, -10**6], [-10**6, 10**6], [0, 0], [10**6, 0], [0, 10**6], [-10**6, 0], [0, -10**6]]),
    case("h-circle", True, circle),
]
for i, (n, w, h) in enumerate([(12, 5, 5), (30, 12, 12), (60, 40, 9), (100, 30, 30)]):
    tests.append(case(f"h-rand-{i}", True, scatter(rng, n, w, h)))
tests.append(case("h-large-none", True, scatter(rng, 500, 2 * 10**6, 2 * 10**6)))
tests.append(case("h-large-grid", True, [[43 * (i % 25) + 7 * (i // 25), 43 * (i // 25) - 7 * (i % 25)] for i in rng.sample(range(625), 500)]))
tests.append(case("h-large-circles", True, rng.sample(sorted({(k * x + dx, k * y) for x, y in wide for k, dx in [(1, 0), (2, 0), (3, 7), (400, 0)]}), min(4 * len(wide), 400))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", len(circle), len(wide))
import time
for t in tests[-4:]:
    s = time.time(); mod.Solution().largestCanvas(t["calls"][0]["args"][0]); print(t["id"], t["expected"], round(time.time() - s, 3))
