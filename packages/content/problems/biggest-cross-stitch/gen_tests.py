"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every size at every centre."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(cloth):
    stitches = {(r, c) for r, row in enumerate(cloth) for c, cell in enumerate(row) if cell == "#"}
    for size in range(min(len(cloth), len(cloth[0])), 0, -1):
        offsets = {(d * i, e * i) for i in range(size) for d in (-1, 1) for e in (-1, 1)}
        centres = [(r, c) for r, c in stitches if all((r + y, c + x) in stitches for y, x in offsets)]
        if centres: return list(min(centres))
    return []


def case(id, hidden, cloth, explanation=None, expected=None):
    assert 1 <= len(cloth) <= 300 and 1 <= len(cloth[0]) <= 300, id
    assert all(len(row) == len(cloth[0]) and set(row) <= {"#", "."} for row in cloth), id
    got = mod.Solution().biggestCross(list(cloth))
    if expected is None: expected = brute(cloth)
    assert got == expected, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "biggestCross", "args": [cloth]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, density, crosses=()):
    """Random stitches, with a whole cross laid over them for each (row, column, size)."""
    grid = [["#" if rng.random() < density else "." for _ in range(cols)] for _ in range(rows)]
    for r, c, size in crosses:
        for i in range(size):
            for d in (-1, 1):
                grid[r + d * i][c + i] = grid[r + d * i][c - i] = "#"
    return ["".join(row) for row in grid]


rng = random.Random(1204)
tests = [
    case("s1", False, ["#...#.", ".#.##.", "..#...", ".#.#.#", "#...#."], "The cross around [2, 2] has size 3. No other cross is larger than size 1."),
    case("s2", False, ["#.#.#", ".#.#.", "#.#.#"],
         "The crosses around [1, 1] and [1, 3] both have size 2. They are in the same row, and column 1 is smaller."),
    case("s3", False, [".#.#", "..#.", ".#.."], "The stitch at [1, 2] has none below it to the right, so there are only crosses of size 1. The first stitch in row 0 is at column 1."),
    case("h-empty", True, ["...", "..."]),
    case("h-one", True, ["#"]),
    case("h-last-cell", True, ["..", ".#"]),
    case("h-one-row", True, [".####"]),
    case("h-plus", True, ["..#..", "..#..", "#####", "..#..", "..#.."]),
    case("h-full-even", True, ["#" * 6] * 6),
    case("h-later-larger", True, rand(rng, 14, 14, 0, [(2, 2, 3), (9, 8, 5)])),
    case("h-tie-rows", True, rand(rng, 20, 20, 0, [(6, 15, 4), (12, 4, 4)])),
]
for _ in range(1500):
    case("check", True, rand(rng, rng.randint(1, 8), rng.randint(1, 8), rng.choice([0.3, 0.6, 0.8, 0.95])))
for i, (rows, cols, density) in enumerate([(12, 30, 0.6), (40, 25, 0.8), (50, 50, 0.95)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, rows, cols, density)))
tests.append(case("h-hidden-cross", True, rand(rng, 100, 100, 0.5, [(60, 41, 30)])))
# All but full: the largest crosses sit near the middle, and growing one at every centre is slow.
full = [["#"] * 300 for _ in range(300)]
for r, c in [(0, 0), (1, 299), (298, 1), (299, 150)]: full[r][c] = "."
tests.append(case("h-large", True, ["".join(row) for row in full], expected=[148, 149]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
