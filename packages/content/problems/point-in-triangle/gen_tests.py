"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an independent doubled-area test."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def area2(a, b, c):
    return abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))


def by_area(tri, pts):
    a, b, c = tri
    whole = area2(a, b, c)
    if whole == 0:
        return [False] * len(pts)
    return [area2(p, a, b) + area2(p, b, c) + area2(p, c, a) == whole for p in pts]


def case(id, hidden, tri, pts, explanation=None):
    got = mod.Solution().insideTriangle([list(p) for p in tri], [list(p) for p in pts])
    assert got == by_area(tri, pts), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "insideTriangle", "args": [tri, pts]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def near(rng, tri, k, spread):
    xs = [p[0] for p in tri]; ys = [p[1] for p in tri]
    out = []
    for _ in range(k):
        if rng.random() < 0.3:  # a point on an edge (integer points along it)
            a, b = rng.sample(tri, 2)
            from math import gcd
            g = gcd(abs(b[0] - a[0]), abs(b[1] - a[1])) or 1
            t = rng.randint(0, g)
            out.append([a[0] + (b[0] - a[0]) // g * t, a[1] + (b[1] - a[1]) // g * t])
        else:
            out.append([rng.randint(min(xs) - spread, max(xs) + spread), rng.randint(min(ys) - spread, max(ys) + spread)])
    return out


rng = random.Random(4)
B = 10**8
tests = [
    case("s1", False, [[0, 0], [4, 0], [0, 4]], [[1, 1], [2, 2], [3, 3], [0, -1]], "[2, 2] is on the hypotenuse; [3, 3] is just outside."),
    case("s2", False, [[0, 0], [2, 2], [4, 4]], [[1, 1], [0, 0], [5, 0]], "The corners are collinear, so nothing belongs to the triangle."),
    case("s3", False, [[0, 0], [0, 6], [6, 0]], [[0, 0], [0, 6], [3, 0], [2, 2], [6, 1]], "Corners and edge points count; the triangle is listed clockwise."),
    case("h-coincident-corners", True, [[1, 1], [1, 1], [5, 3]], [[1, 1], [3, 2]]),
    case("h-huge", True, [[-B, -B], [B, -B], [0, B]], [[0, 0], [B, B], [-B, -B], [0, B], [1, B], [-B // 2, 0], [-B // 2 - 1, 0]]),
    case("h-thin", True, [[0, 0], [B, 1], [B, 0]], [[B // 2, 0], [B // 2, 1], [B - 1, 1], [B, 1]]),
]
for i, (k, span) in enumerate([(20, 10), (200, 1000), (2000, B), (6000, B)]):
    tri = [[rng.randint(-span, span), rng.randint(-span, span)] for _ in range(3)]
    tests.append(case(f"h-rand-{i}", True, tri, near(rng, tri, k, span // 4 + 1)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
