"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every rounding."""
import json, random, importlib.util, pathlib
from itertools import product

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(cents, total):
    choices = [sorted({c // 100, -(-c // 100)}) for c in cents]
    fits = [p for p in product(*choices) if sum(p) == total]
    # Least error first; then the larger value at the first line that differs.
    return list(min(fits, key=lambda p: (sum(abs(100 * d - c) for d, c in zip(p, cents)), [-d for d in p]), default=[]))


def case(id, hidden, cents, total, explanation=None):
    got = mod.Solution().roundLines(list(cents), total)
    if len(cents) <= 12: assert got == brute(cents, total), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "roundLines", "args": [cents, total]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


floors = lambda cents: sum(c // 100 for c in cents)
rng = random.Random(143)
for n in range(1, 4):
    for cents in product([0, 1, 50, 99, 100, 150, 199], repeat=n):
        for total in range(floors(cents) + n + 2):
            assert mod.Solution().roundLines(list(cents), total) == brute(cents, total), (cents, total)
for _ in range(1500):
    cents = [rng.choice([rng.randint(0, 500), 100 * rng.randint(0, 5) + rng.choice([0, 30, 50, 70])]) for _ in range(rng.randint(1, 8))]
    total = max(0, floors(cents) + rng.randint(-1, len(cents) + 1))
    assert mod.Solution().roundLines(list(cents), total) == brute(cents, total), (cents, total)

tests = [
    case("s1", False, [240, 1075, 360, 500], 22, "2 + 11 + 4 + 5 = 22 with errors of 40, 25, 40 and 0 cents. Every other way to reach 22 has a larger error."),
    case("s2", False, [150, 320, 250, 750], 15, "Two of the lines with 50 cents must go up. Every choice of two has an error of 170, and the answer rounds up the earliest ones: 2 + 3 + 3 + 7."),
    case("s3", False, [300, 410], 9, "The first line stays 3 and the second becomes 4 or 5, so the sum is 7 or 8, never 9."),
    case("h-one-down", True, [199], 1),
    case("h-zero", True, [0, 0], 0),
    case("h-too-small", True, [250, 250], 3),
    case("h-all-down", True, [199, 299, 99], 3),
    case("h-all-up", True, [101, 201, 1, 400], 10),
    case("h-whole-cannot-rise", True, [500, 700, 120], 14),
    case("h-against-nearest", True, [110, 220, 330, 405], 13),
    case("h-ties-around-larger", True, [130, 180, 230, 280, 330, 380, 430], 20),
]
for i, n in enumerate([7, 10, 12]):
    cents = [rng.randint(0, 3000) for _ in range(n)]
    tests.append(case(f"h-rand-{i}", True, cents, floors(cents) + n // 2))
ties = [100 * rng.randint(0, 50) + rng.choice([0, 25, 50, 75]) for _ in range(400)]
tests.append(case("h-many-ties", True, ties, floors(ties) + 150))
large = [rng.randint(0, 10**7) for _ in range(10000)]
tests.append(case("h-large", True, large, round(sum(large) / 100)))
most = [10**7 - 1] * 10000
tests.append(case("h-large-equal", True, most, floors(most) + 5000))
tests.append(case("h-large-impossible", True, [10**7] * 1000, 2 * 10**9))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:8] for t in tests])
