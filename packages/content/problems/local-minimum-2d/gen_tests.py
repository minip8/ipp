"""Regenerates tests.json. Every expected value is "ok": the harness checks the candidate's answer
and probe count itself. Includes corridor grids, where walking downhill from a corner visits about
half the cells and so blows the budget."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
rng = random.Random(9)


def case(id, hidden, grid, explanation=None):
    flat = [x for row in grid for x in row]
    assert len(set(flat)) == len(flat) and len({len(r) for r in grid}) == 1, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "check", "args": [grid]}], "expected": ["ok"]}
    if explanation: t["explanation"] = explanation
    return t


def random_grid(rows, cols, span=10**9):
    vals = rng.sample(range(-span, span), rows * cols)
    return [vals[r * cols:(r + 1) * cols] for r in range(rows)]


def corridor(rows, cols):
    """Even rows are a corridor, odd rows walls with one gap at alternating ends. Values fall along
    the corridor; walls are higher than everything on it. The only local minimum is its far end."""
    assert rows % 2 == 1
    path = []
    for r in range(0, rows, 2):
        cs = range(cols) if (r // 2) % 2 == 0 else range(cols - 1, -1, -1)
        path += [(r, c) for c in cs]
        if r + 1 < rows:
            path.append((r + 1, cols - 1 if (r // 2) % 2 == 0 else 0))
    grid = [[None] * cols for _ in range(rows)]
    for k, (r, c) in enumerate(path):
        grid[r][c] = len(path) - k
    wall = len(path) + 1
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] is None:
                grid[r][c] = wall; wall += 1
    return grid


tests = [
    case("s1", False, [[9, 3, 5], [2, 8, 7], [6, 1, 4]], "[0, 1], [1, 0] and [2, 1] are all local minima; any one is accepted."),
    case("s2", False, [[7]], "A single cell is a local minimum."),
    case("s3", False, [[4, 5, 6, 7, 8, 9]], "One row: only the first cell, which has no left neighbour."),
    case("h-column", True, [[9], [8], [7], [6], [5]]),
    case("h-two-by-two", True, [[1, 2], [3, 4]]),
    case("h-corner-far", True, [[10, 9, 8], [9 + 10, 7, 6], [20, 21, 0]]),
    case("h-corridor-small", True, corridor(5, 6)),
]
for i, (r, c) in enumerate([(3, 7), (8, 2), (10, 10), (25, 40), (40, 25)]):
    tests.append(case(f"h-rand-{i}", True, random_grid(r, c)))
tests.append(case("h-rand-wide", True, random_grid(2, 300)))
tests.append(case("h-corridor-large", True, corridor(101, 101)))
tests.append(case("h-corridor-tall", True, corridor(151, 60)))
tests.append(case("h-rand-large", True, random_grid(90, 90, 10**5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
