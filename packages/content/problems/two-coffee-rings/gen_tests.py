"""Regenerates tests.json deterministically from the Python reference solution, cross-checked by
walking along the line through both centres and looking at where the rings cut it."""
import json, random, importlib.util, pathlib
from decimal import Decimal, getcontext

getcontext().prec = 80
here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(x1, y1, r1, x2, y2, r2):
    # Ring 1 cuts the line of the centres at -r1 and r1, ring 2 at d - r2 and d + r2.
    d = Decimal((x1 - x2) ** 2 + (y1 - y2) ** 2).sqrt()
    a, b, c, e = Decimal(-r1), Decimal(r1), d - r2, d + r2
    if d == 0: return "same" if b == e else "concentric"
    if b == c: return "outside"
    if a == c or b == e: return "inside"
    within = (a < c and e < b) or (c < a and b < e)
    return "apart" if b < c or within else "crossing"


def case(id, hidden, pairs, explanation=None):
    got = mod.Solution().compareRings([list(p) for p in pairs])
    assert got == [brute(*p) for p in pairs], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "compareRings", "args": [pairs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


TRIPLES = [(3, 4, 5), (5, 12, 13), (8, 15, 17), (20, 21, 29), (1, 0, 1), (0, 1, 1)]


def near_touch(rng, top):
    """A pair that touches, or misses touching by 1 in the squared distance, with numbers near `top`."""
    kind = rng.randrange(3)
    if kind == 0:  # exact
        a, b, c = rng.choice(TRIPLES)
        k = rng.randint(max(1, top // c // 2), max(1, top // c))
        dx, dy, reach = a * k, b * k, c * k
    elif kind == 1:  # squared distance one too large
        reach = rng.randint(max(2, top // 2), top)
        dx, dy = reach, 1
    else:  # one too small: (2m²)² + (2m)² = (2m² + 1)² - 1
        m = rng.randint(1, max(1, int((top // 2 - 1) ** 0.5)))
        dx, dy, reach = 2 * m * m, 2 * m, 2 * m * m + 1
    if rng.random() < 0.5: dx, dy = dy, dx
    if rng.random() < 0.5:
        r1 = rng.randint(max(1, reach - 10**9), min(10**9, reach - 1)); r2 = reach - r1  # r1 + r2 == reach
    else:
        reach_ok = reach < 10**9
        if not reach_ok: return near_touch_small(rng)
        r1 = rng.randint(1, 10**9 - reach); r2 = r1 + reach  # r2 - r1 == reach
    return place(rng, dx, dy, r1, r2)


def near_touch_small(rng):
    return place(rng, 999_999_998, 1, 1, 999_999_999)


def place(rng, dx, dy, r1, r2):
    x = rng.randint(-10**9, 10**9 - dx); y = rng.randint(-10**9, 10**9 - dy)
    p, q = [x, y, r1], [x + dx, y + dy, r2]
    if rng.random() < 0.5: p[0], q[0] = q[0], p[0]
    return q + p if rng.random() < 0.5 else p + q


def small(rng, n, span, radius):
    return [[rng.randint(-span, span), rng.randint(-span, span), rng.randint(1, radius),
             rng.randint(-span, span), rng.randint(-span, span), rng.randint(1, radius)] for _ in range(n)]


B = 10**9
rng = random.Random(458)
tests = [
    case("s1", False, [[0, 0, 2, 6, 8, 8], [0, 0, 5, 3, 0, 4], [1, 1, 9, 2, 1, 3]],
         "The first two rings meet only at (1.2, 1.6). The second pair meets at two points, one above and one below the x-axis. The last ring is surrounded by its partner and never reaches it."),
    case("s2", False, [[4, -2, 7, 4, -2, 7], [4, -2, 7, 4, -2, 6]],
         "Both pairs share the centre (4, -2). Only the first pair has equal radii too."),
    case("s3", False, [[0, 0, 6, 2, 0, 4], [0, 0, 6, 3, 0, 4], [0, 0, 6, 11, 0, 4]],
         "The ring of radius 4 first touches the large one from within at (6, 0), then crosses it, then lies one unit beside it."),
    case("h-one", True, [[0, 0, 1, 2, 0, 1]]),
    case("h-equal-radii", True, [[0, 0, 3, d, 0, 3] for d in range(8)]),
    case("h-slide", True, [[-5, 2, 9, -5 + d, 2, 4] for d in range(16)]),
    case("h-slide-swapped", True, [[7, -d, 2, 7, 0, 6] for d in range(11)]),
    case("h-far-corners", True, [[-B, -B, B, B, B, B], [-B, 0, B, B, 0, B], [-B, 0, B, B, 1, B], [B, -B, B, B, B, B - 1],
                                 [-B, -B, 1, B, B, 1], [B, B, B, B, B, 1], [B, B, B, B, B, B]]),
    case("h-hair", True, [[0, 0, B, B, 1, 1], [0, 0, B, B - 1, 1, 1], [0, 0, B, B - 1, 0, 1], [-B, 0, B, B - 1, 1, B - 1],
                          [-B, 0, B, B - 1, 0, B - 1], [0, 0, 1, 999_999_998, 1, 999_999_999]]),
    case("h-wrap-32", True, [[0, 0, 1, 65536, 0, 1], [0, 0, 65536, 0, 65536, 65536], [0, 0, 32768, 65536, 65536, 32768]]),
]
for i, (n, span, radius) in enumerate([(60, 3, 4), (200, 6, 8), (300, 30, 40)]):
    tests.append(case(f"h-rand-{i}", True, small(rng, n, span, radius)))
tests.append(case("h-touch-medium", True, [near_touch(rng, 10**5) for _ in range(300)]))
tests.append(case("h-touch-big", True, [near_touch(rng, 2 * 10**9) for _ in range(500)]))
tests.append(case("h-large", True, small(rng, 1000, B, B)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
from collections import Counter
print(len(tests), "tests", Counter(w for t in tests for w in t["expected"][0]))
