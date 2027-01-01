"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the sum of every allowed walk."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(tiles):
    n = len(tiles)
    return max(sum(tiles[l:r + 1]) for l in range(n) for r in range(l, n) if tiles[l] == tiles[r])


def case(id, hidden, tiles, explanation=None):
    got = mod.Solution().bestWalk(list(tiles))
    if len(tiles) <= 300: assert got == brute(tiles), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestWalk", "args": [tiles]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for n in range(1, 7):
    for tiles in itertools.product([-3, -1, 0, 2], repeat=n):
        assert mod.Solution().bestWalk(list(tiles)) == brute(tiles), tiles

rng = random.Random(11)
rand = lambda n, lo, hi: [rng.randint(lo, hi) for _ in range(n)]
tests = [
    case("s1", False, [3, -8, 3, 6, -2, 3, 7], "From tile 2 to tile 5: 3 + 6 - 2 + 3 = 10. The walk from tile 0 to tile 5 scores only 5, and tile 6 on its own 7."),
    case("s2", False, [-4, -2, -9, -2], "Every walk scores below zero. Staying on a tile showing -2 loses the least."),
    case("s3", False, [5, -3, 1, -3, 4, 5], "From the first 5 to the last: 5 - 3 + 1 - 3 + 4 + 5 = 9."),
    case("h-single", True, [-1000000000]),
    case("h-single-beats", True, [1, 2, 50, -60, 2, 1]),
    case("h-all-different", True, [4, 9, -3, 8, 7, 1]),
    case("h-zeros", True, [0, -5, 0, 0, -1]),
    case("h-negative-ends", True, [-2, 9, 9, -2, -50, -2, 3]),
    case("h-deep-dip", True, [100, -150, 90, 30, 100, -400, 6, 7]),
    case("h-later-start", True, [7, -20, 7, 5, -30, 7, 12, 7, -1, 7, -9]),
    case("h-overflow", True, [10**9] * 50),
    case("h-overflow-negative", True, [10**9] + [-10**9] * 50 + [10**9]),
]
for i, a in enumerate([(12, -3, 3), (60, -10, 10), (300, -40, 45), (300, -5, 4)]):
    tests.append(case(f"h-rand-{i}", True, rand(*a)))
tests.append(case("h-large-few-numbers", True, rand(60000, -4, 4)))
pool = rand(3000, -10**9, 10**9)
tests.append(case("h-large-wide", True, [rng.choice(pool) for _ in range(14000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
