"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against cutting up the bits as text and searching for the nearest byte with exact fractions."""
import json, random, importlib.util, pathlib
from fractions import Fraction
from functools import cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

@cache
def nearest(v, most):
    gaps = sorted((abs(Fraction(x, 255) - Fraction(v, most)), x) for x in range(256))
    assert gaps[0][0] < gaps[1][0]
    return gaps[0][1]


def brute(row, low_first):
    out = []
    for i in range(0, len(row), 2):
        pair = row[i:i + 2]
        if low_first: pair.reverse()
        bits = "".join(f"{b:08b}" for b in pair)
        out += [nearest(int(part, 2), 2 ** len(part) - 1) for part in (bits[:5], bits[5:11], bits[11:])]
    return out


def case(id, hidden, row, low_first, explanation=None):
    got = mod.Solution().widen(list(row), low_first)
    assert got == brute(row, low_first), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "widen", "args": [row, low_first]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def store(pixels, low_first):
    return [b for p in pixels for b in ((p % 256, p // 256) if low_first else (p // 256, p % 256))]


def rand(rng, n): return [rng.randrange(256) for _ in range(2 * n)]


rng = random.Random(646)
reds, greens, blues = [v * 2048 for v in range(32)], [v * 32 for v in range(64)], list(range(32))
tests = [
    case("s1", False, [100, 253], True, "The pixel is 64868: red 31, green 43, blue 4. They become 255, 174.05 and 32.90, rounded to 255, 174 and 33."),
    case("s2", False, [255, 255, 0, 0, 248, 0], False, "White, black, and a pixel with full red only."),
    case("s3", False, [24, 99], False, "The high byte comes first: 24 * 256 + 99 = 6243, which is red 3, green 3, blue 3. Out of 31, a 3 becomes 24.68, rounded to 25. Out of 63 it becomes 12.14, rounded to 12."),
    case("h-empty", True, [], True),
    case("h-reds", True, store(reds, True), True),
    case("h-greens", True, store(greens, True), True),
    case("h-blues", True, store(blues, True), True),
    case("h-reds-high-first", True, store(reds, False), False),
    case("h-greens-high-first", True, store(greens, False), False),
    case("h-blues-high-first", True, store(blues, False), False),
    case("h-greys", True, store([v * 2048 + (2 * v + v // 16) * 32 + v for v in range(32)], True), True),
    case("h-all-full", True, [255] * 40, True),
]
for i, n in enumerate([5, 50, 400]): tests.append(case(f"h-rand-{i}", True, rand(rng, n), i % 2 == 0))
tests.append(case("h-large", True, rand(rng, 4500), True))
tests.append(case("h-large-high-first", True, rand(rng, 4500), False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
