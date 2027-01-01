"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up the middle of every pair."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(v):
    count = 0
    for i in range(len(v)):
        middle = 0
        for j in range(i + 1, len(v)):
            count += v[i] == v[j] == middle
            middle += v[j]
    return count


def case(id, hidden, v, explanation=None):
    assert 1 <= len(v) <= 10**5 and all(abs(x) <= 10**9 for x in v), id
    got = mod.Solution().countEchoes(list(v))
    if len(v) <= 1500: assert got == brute(v), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countEchoes", "args": [v]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def planted(rng, blocks, big):
    """Blocks [x, a, b, x] with a + b = x; every second block starts on the last x of the one before."""
    v = []
    for b in range(blocks):
        if b % 2 == 0: x = rng.randint(-big // 2, big // 2); v.append(x)
        a = rng.randint(-big // 2, big // 2)
        v += [a, x - a, x]
    return v


rng = random.Random(236)
B = 10**9
tests = [
    case("s1", False, [4, 1, 3, 4, -2, 6, 4], "Days 0 and 3 with 1 + 3 = 4 between them, and days 3 and 6 with -2 + 6 = 4."),
    case("s2", False, [0, 0, 5, 0], "Days 0 and 1 have nothing between them, which adds up to 0. For days 0 and 3, and for days 1 and 3, the middle adds up to 5."),
    case("s3", False, [-3, -3, -3, 2, 1, -3], "Days 0 and 2 with -3 between them, and days 0 and 5 with -3 - 3 + 2 + 1 = -3. Days 2 and 5 have 2 + 1 = 3 between them, which is not -3."),
    case("h-single-zero", True, [0]),
    case("h-single", True, [7]),
    case("h-neighbours", True, [5, 5]),
    case("h-same-sum-other-value", True, [3, 1, 2, 5, 3, 2, 2, 4, 0, 0, 4, 7]),
    case("h-alternating", True, [1, -1] * 60),
    case("h-zeros", True, [0] * 300),
    case("h-ones", True, [1] * 300),
    case("h-overflow", True, [B, B, B, B, -B, -B, B, -B, B, B] * 30),
    # The middle is 2^32 more than the value at the ends.
    case("h-wraps", True, [5, B, B, B, B, 294967296 + 5, 5]),
]
for i, (n, lo, hi) in enumerate([(12, -2, 2), (100, -3, 3), (1000, -1, 1), (1500, -10, 10), (1500, 0, 2)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(lo, hi) for _ in range(n)]))
tests.append(case("h-planted", True, planted(rng, 400, B)))
tests.append(case("h-large-planted", True, planted(rng, 1500, B)))
tests.append(case("h-large", True, [rng.choice((0, 0, 0, 0, 1, -1)) for _ in range(45000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [(t["id"], t["expected"][0]) for t in tests])
import time
for v in ([rng.randint(-B, B) for _ in range(10**5)], [0] * 10**5):
    t0 = time.perf_counter(); r = mod.Solution().countEchoes(v); print(r, time.perf_counter() - t0)
