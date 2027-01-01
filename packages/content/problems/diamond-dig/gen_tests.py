"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up every diamond square by square."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(field):
    rows, cols, best = len(field), len(field[0]), None
    for r in range(rows):
        for c in range(cols):
            for k in range(max(rows, cols)):
                dig = [(r + a, c + b) for a in range(-k, k + 1) for b in range(-k, k + 1) if abs(a) + abs(b) <= k]
                if all(0 <= y < rows and 0 <= x < cols for y, x in dig):
                    total = sum(field[y][x] for y, x in dig)
                    best = total if best is None else max(best, total)
    return best


def case(id, hidden, field, explanation=None):
    got = mod.Solution().bestDig([list(row) for row in field])
    if len(field) * len(field[0]) <= 200: assert got == brute(field), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestDig", "args": [field]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, lo, hi):
    return [[rng.randint(lo, hi) for _ in range(cols)] for _ in range(rows)]


def rings(size, worth):
    """A square field whose value depends only on the distance from the middle."""
    mid = size // 2
    return [[worth(abs(r - mid) + abs(c - mid)) for c in range(size)] for r in range(size)]


rng = random.Random(243)
for _ in range(300):
    f = rand(rng, rng.randint(1, 7), rng.randint(1, 7), -9, 9)
    assert mod.Solution().bestDig(f) == brute(f)
hill = rand(rng, 150, 150, -60, 40)
for r in range(150):
    for c in range(150):
        if abs(r - 80) + abs(c - 70) <= 48: hill[r][c] += 25
tests = [
    case("s1", False, [[9, -1, 1, 0], [3, 4, 5, -2], [-6, 1, 3, 7]], "4 - 1 + 3 + 5 + 1 = 12, centred on row 1, column 1."),
    case("s2", False, [[-5, -3], [-4, -8]], "No larger dig fits than a single square, and every square costs something. -3 is the least bad."),
    case("s3", False, [[0, 0, 6, 0, 0], [0, 6, -4, 6, 0], [6, -4, -4, -4, 6], [0, 6, -4, 6, 0], [0, 0, 6, 0, 0]],
         "The dig of radius 2 takes in eight squares worth 6 and five worth -4: 48 - 20 = 28."),
    case("h-one", True, [[-10000]]),
    case("h-row", True, [[3, -1, 8, 8, 8, -2]]),
    case("h-column", True, [[-3], [-1], [-8]]),
    case("h-corners", True, [[50, 1, 50], [1, 1, 1], [50, 1, 50]]),
    case("h-outer-ring", True, rings(13, lambda d: 30 if d == 6 else -5)),
    case("h-middle-size", True, rings(13, lambda d: 4 if d <= 3 else -7)),
    case("h-two-by-many", True, rand(rng, 2, 60, -99, 99)),
    case("h-all-max", True, [[10**4] * 41 for _ in range(41)]),
]
for i, a in enumerate([(3, 3, -9, 9), (9, 14, -20, 20), (14, 9, -10, 14), (13, 13, -3, 2)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-wide", True, rand(rng, 30, 150, -50, 52)))
tests.append(case("h-large", True, hill))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
