"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a cheapest path over the dry stones, for every water level that matters."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
M = 10**9
TOP = 9 * 10**15  # JSON numbers above 2^53 get rounded
W = 94868329  # the widest river that one jump can cross with that energy


def crosses(stones, width, reach, energy, level):
    at = [0] + sorted(p for p, h in stones if h >= level) + [width]
    cheapest = [0]
    for j in range(1, len(at)):
        cheapest.append(min((cheapest[i] + (at[j] - at[i]) ** 2 for i in range(j) if at[j] - at[i] <= reach), default=float("inf")))
    return cheapest[-1] <= energy


def brute(stones, width, reach, energy):
    if crosses([], width, reach, energy, 0): return -2
    levels = {h + d for _, h in stones for d in (0, 1)}
    return max((w for w in levels if crosses(stones, width, reach, energy, w)), default=-1)


def case(id, hidden, stones, width, reach, energy, want=None, explanation=None):
    assert len(stones) <= 10**5 and len({p for p, _ in stones}) == len(stones)
    assert 1 <= width <= M and 1 <= reach <= M and 1 <= energy <= TOP
    assert all(0 < p < width and 1 <= h <= M for p, h in stones)
    got = mod.Solution().highestWater([list(s) for s in stones], width, reach, energy)
    if len(stones) <= 60: assert got == brute(stones, width, reach, energy), id
    assert want in (None, got), (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "highestWater", "args": [stones, width, reach, energy]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, width, tallest): return [[p, rng.randint(1, tallest)] for p in rng.sample(range(1, width), n)]


def usage(stones, width, level):
    """The longest jump and the cost when the goat uses all stones that are dry at this level."""
    at = [0] + sorted(p for p, h in stones if h >= level) + [width]
    jumps = [b - a for a, b in zip(at, at[1:])]
    return max(jumps), sum(d * d for d in jumps)


rng = random.Random(717)
small = [[8, 7], [3, 5], [6, 2]]
tests = [
    case("s1", False, small, 10, 7, 40, 5, "At level 5 the jumps 3, 5 and 2 cost 38. At level 6 the first jump would be 8 metres."),
    case("s2", False, small, 10, 7, 37, 2, "At level 2 all three stones are dry, and the jumps 3, 3, 2 and 2 cost 26. At level 3 the stone at 6 is under water, and the jumps 3, 5 and 2 cost 38, one too many."),
    case("s3", False, small, 10, 2, 100, -1, "Even with all stones dry, the first stone is 3 metres away."),
    case("h-no-stones-needed", True, small, 10, 10, 100, -2),
    case("h-one-energy-short", True, small, 10, 10, 99, 7),
    case("h-one-metre-short", True, small, 10, 9, 100, 7),
    case("h-no-stones", True, [], 5, 4, 1000, -1),
    case("h-no-stones-short-river", True, [], 1, 1, 1, -2),
    case("h-energy-fails-with-all", True, small, 10, 10, 25, -1),
    case("h-energy-just-enough-with-all", True, small, 10, 10, 26, 2),
    case("h-equal-heights", True, [[p, 30] for p in range(2, 20, 2)], 20, 3, 400, 30),
    case("h-long-jumps", True, [[W // 2, M], [1, 1], [W - 1, 1]], W, W // 2 + 1, TOP, M),
    case("h-longest-jump-crosses", True, [[W // 2, 9]], W, M, W * W, -2),
    case("h-longest-jump-one-short", True, [[W // 2, 9], [W - 1, 1]], W, M, W * W - 1, 9),
    case("h-widest-river", True, [[p, p // 5000000] for p in range(5000000, M, 5000000)], M, M, TOP, 13),
]
for i, (n, width, tallest) in enumerate([(6, 15, 8), (25, 60, 12), (40, 1000, 500), (60, W, M)]):
    stones = rand(rng, n, width, tallest)
    jump, cost = usage(stones, width, sorted(h for _, h in stones)[n * 2 // 3])
    tests.append(case(f"h-rand-jump-{i}", True, stones, width, jump, TOP))
    tests.append(case(f"h-rand-energy-{i}", True, stones, width, M, cost + rng.randint(0, 5)))
# The answer is near the middle height, so that trying the heights one by one takes long from either end.
big = [[p, h] for p, h in zip(rng.sample(range(1, 10**6), 9000), rng.sample(range(1, 10**6), 9000))]
jump, cost = usage(big, 10**6, sorted(h for _, h in big)[4500])
tests.append(case("h-large", True, big, 10**6, 10**6 - 1, cost))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests: print(t["id"], t["expected"][0], end="; ")
print(len(tests), "tests")
