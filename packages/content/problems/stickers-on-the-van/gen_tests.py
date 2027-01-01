"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing the corners of every pair of squares."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(centres):
    def meet(a, b):
        return all(max(p - 1, q - 1) <= min(p + 1, q + 1) for p, q in zip(a, b))
    return sum(meet(a, b) for a, b in combinations(centres, 2))


def case(id, hidden, centres, explanation=None):
    assert 1 <= len(centres) <= 10**5
    assert all(len(c) == 2 and max(map(abs, c)) <= 10**9 for c in centres), id
    got = mod.Solution().touchingPairs([list(c) for c in centres])
    if len(centres) <= 800: assert got == brute(centres), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "touchingPairs", "args": [centres]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, wide, high, x0=0, y0=0):
    return [[x0 + rng.randint(0, wide), y0 + rng.randint(0, high)] for _ in range(n)]


rng = random.Random(78)
B = 10**9
tests = [
    case("s1", False, [[0, 0], [2, 1], [4, 3], [5, 0], [2, 1]],
         "0 with 1, 0 with 4, 1 with 2, 1 with 4 and 2 with 4. Sticker 3 is on its own."),
    case("s2", False, [[-1, -1], [1, 1], [-1, 2], [2, -1]],
         "The first two share the corner (0, 0). Sticker 1 also shares part of an edge with sticker 2, which reaches from -2 to 0 in x and from 1 to 3 in y, and part of another edge with sticker 3."),
    case("s3", False, [[7, 7], [7, 7], [7, 7], [7, 10]], "The three on the same spot make three pairs. The fourth begins at y = 9, and the others end at y = 8."),
    case("h-one", True, [[0, 0]]),
    case("h-block", True, [[x, y] for x in range(-3, 4) for y in range(-3, 4)]),
    case("h-one-centre", True, [[0, 0]] + [[x, y] for x in (-3, -2, 2, 3) for y in (-3, -2, 2, 3)]),
    case("h-corners", True, [[x, y] for x in (-B, -B + 2, B - 2, B) for y in (-B, -B + 2, B - 3, B)]),
    case("h-row", True, [[x, 5] for x in range(-100, 100, 2)]),
    case("h-far-apart", True, [[3 * (i % 20), 3 * (i // 20)] for i in range(400)]),
]
for i, a in enumerate([(30, 8, 8, -4, -4), (200, 30, 30, -15, -15), (700, 6, 6), (800, 60, 60, B - 60, -B), (800, 300, 5, -B, B - 5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-heap", True, rand(rng, 9000, 5, 3)))
tests.append(case("h-large-column", True, rand(rng, 4500, 2, 20000)))
if __name__ == "__main__":
    (here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
    print(len(tests), "tests")
