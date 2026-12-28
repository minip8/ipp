"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking from every drone."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def measure(grid, r, c):
    out = []
    for dr, dc in ((0, -1), (-1, 0), (1, 0), (0, 1)):
        y, x, k = r + dr, c + dc, 1
        while 0 <= y < len(grid) and 0 <= x < len(grid[0]) and grid[y][x] != "#": y += dr; x += dc; k += 1
        out.append(k)
    return out


def case(id, hidden, grid, query, explanation=None):
    got = mod.Solution().findDrones(list(grid), list(query))
    assert got == [[r, c] for r, row in enumerate(grid) for c, ch in enumerate(row) if ch == "D" and measure(grid, r, c) == query], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findDrones", "args": [grid, query]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, m, n, pillars):
    grid = ["".join("#" if rng.random() < pillars else rng.choice("D.") for _ in range(n)) for _ in range(m)]
    drones = [(r, c) for r in range(m) for c in range(n) if grid[r][c] == "D"]
    return grid, measure(grid, *rng.choice(drones))


rng = random.Random(4)
tests = [
    case("s1", False, ["D..#", "#.D.", "..#D"], [2, 2, 1, 2], "Left: the pillar in column 0. Up: the wall. Down: the pillar below. Right: the wall."),
    case("s2", False, ["DDD"], [2, 1, 1, 2], "Drones do not block each other, so the middle one measures 2 on both sides."),
    case("s3", False, ["#D#", ".D."], [2, 1, 2, 2], "The upper drone has pillars on both sides; the lower one is two steps from the wall above."),
    case("h-one", True, ["D"], [1, 1, 1, 1]),
    case("h-none", True, ["..", "##"], [1, 1, 1, 1]),
    case("h-order", True, ["....", ".D..", "....", "....", "...."], [2, 2, 4, 3]),
    case("h-order-no", True, ["....", ".D..", "....", "....", "...."], [2, 4, 2, 3]),
]
for i, (m, n, p) in enumerate([(5, 5, 0.3), (1, 40, 0.2), (40, 1, 0.2), (20, 30, 0.4), (30, 20, 0.6), (50, 50, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, m, n, p)))
tests.append(case("h-large-open", True, ["D" * 200] * 200, [100, 100, 101, 101]))
tests.append(case("h-large", True, *rand(rng, 200, 200, 0.5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
