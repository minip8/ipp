"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that lists every reachable place and applies the rules to the list."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(blocks, drips, tap):
    rest = [0] * len(blocks)
    for _ in range(drips):
        level = [b + r for b, r in zip(blocks, rest)]
        target = tap
        for side in (range(tap), range(tap + 1, len(blocks))):
            lower = []
            for p in side:
                path = level[p:tap + 1][::-1] if p < tap else level[tap:p + 1]
                if path == sorted(path, reverse=True) and level[p] < level[tap]: lower.append((level[p], abs(p - tap), p))
            if lower:
                target = min(lower)[2]
                break
        rest[target] += 1
    return [b + r for b, r in zip(blocks, rest)]


def case(id, hidden, blocks, drips, tap, explanation=None):
    got = mod.Solution().levelsAfter(list(blocks), drips, tap)
    if len(blocks) * drips <= 20000: assert got == brute(blocks, drips, tap), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "levelsAfter", "args": [blocks, drips, tap]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(755)
for _ in range(3000):
    n = rng.randint(1, 8)
    b, d, t = [rng.randint(0, 5) for _ in range(n)], rng.randint(0, 15), rng.randrange(n)
    assert mod.Solution().levelsAfter(b, d, t) == brute(b, d, t), (b, d, t)

tests = [
    case("s1", False, [5, 3, 4, 2, 3, 6], 5, 2, "The five drips rest at places 1, 3, 3, 4 and 2, as in the table."),
    case("s2", False, [4, 1, 5, 0, 2], 2, 2, "Both drips go left, to place 1. Place 3 is lower, but left comes first."),
    case("s3", False, [2, 2, 2], 4, 1, "Nothing is lower, so drip 1 rests at the tap. Drip 2 then goes left to place 0 and drip 3 to place 2. Drip 4 finds everything level again."),
    case("h-none", True, [3, 1, 2], 0, 0),
    case("h-single", True, [7], 2000, 0),
    case("h-hidden-hollow", True, [0, 3, 2, 4, 4, 1], 6, 3),
    case("h-flat-then-lower", True, [1, 3, 3, 3, 3, 3, 0], 7, 3),
    case("h-tap-at-left-wall", True, [6, 5, 5, 4, 4, 7], 9, 0),
    case("h-tap-at-right-wall", True, [7, 4, 4, 5, 5, 6], 9, 5),
    case("h-high", True, [10**9, 10**9 - 3, 10**9, 10**9 - 2, 10**9], 12, 2),
]
for i, (n, top, d) in enumerate([(8, 4, 20), (20, 6, 60), (40, 10, 300), (100, 30, 2000)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], d, rng.randrange(n)))
tests.append(case("h-valley", True, [abs(i - 50) for i in range(100)], 2000, 20))
tests.append(case("h-hill", True, [60 - abs(i - 50) for i in range(100)], 2000, 50))
tests.append(case("h-flat", True, [5] * 100, 2000, 50))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
