"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every walk on small fields."""
import json, math, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(field, most):
    rows, cols, count = len(field), len(field[0]), 0
    steps = rows + cols - 2
    for downs in combinations(range(steps), rows - 1):
        r = c = 0
        nettles = field[0][0] == "#"
        for i in range(steps):
            if i in downs: r += 1
            else: c += 1
            nettles += field[r][c] == "#"
        count += nettles <= most
    return count % (10**9 + 7)


def case(id, hidden, field, most, explanation=None):
    rows, cols = len(field), len(field[0])
    assert 1 <= rows <= 200 and 1 <= cols <= 200 and 0 <= most <= 10, id
    assert all(len(row) == cols and set(row) <= {".", "#"} for row in field), id
    got = mod.Solution().countWalks(list(field), most)
    if math.comb(rows + cols - 2, rows - 1) <= 20000: assert got == brute(field, most), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countWalks", "args": [field, most]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, share):
    return ["".join("#" if rng.random() < share else "." for _ in range(cols)) for _ in range(rows)]


rng = random.Random(27)
for _ in range(400):  # cross-check only
    f = rand(rng, rng.randint(1, 5), rng.randint(1, 5), rng.random())
    most = rng.randint(0, 10)
    assert mod.Solution().countWalks(f, most) == brute(f, most), (f, most)

tests = [
    case("s1", False, [".#.", ".#.", "..."], 1,
         "Of the six walks, one meets no nettles, three meet one square of them and two meet two squares."),
    case("s2", False, ["#.#"], 1, "The only walk goes through two squares of nettles: the first and the last."),
    case("s3", False, ["..#.", ".#..", "...."], 0, "Both nettle squares must be avoided. One walk goes down the left side to the bottom row and turns right there; no other walk stays on grass."),
    case("h-one-grass", True, ["."], 0),
    case("h-one-nettle", True, ["#"], 0),
    case("h-one-nettle-allowed", True, ["#"], 1),
    case("h-column", True, [".", "#", ".", "#", "#"], 3),
    case("h-column-too-many", True, ["#", "#", ".", "#", "#"], 3),
    case("h-all-nettles", True, ["#####"] * 6, 10),
    case("h-all-nettles-one-short", True, ["######"] * 6, 10),
    case("h-more-than-needed", True, rand(rng, 4, 4, 0.5), 10),
]
for i, (rows, cols, share, most) in enumerate([(5, 7, 0.4, 2), (8, 8, 0.5, 5), (9, 7, 0.3, 1), (40, 60, 0.25, 9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, rows, cols, share), most))
tests.append(case("h-open-field", True, ["." * 120] * 120, 0))
tests.append(case("h-large", True, rand(rng, 200, 200, 0.12), 10))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
