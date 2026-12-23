"""Regenerates tests.json. Every grid has exactly one local minimum, so the expected cell is the
only correct answer: the judge compares it with the candidate's and has no "any of these" mode.
Includes corridor grids, where walking downhill from a corner visits about half the cells and so
blows the budget."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
rng = random.Random(9)


def around(r, c, rows, cols):
    for nr, nc in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
        if 0 <= nr < rows and 0 <= nc < cols:
            yield nr, nc


def case(id, hidden, grid, explanation=None):
    rows, cols = len(grid), len(grid[0])
    flat = [x for row in grid for x in row]
    assert len(set(flat)) == len(flat) and len({len(r) for r in grid}) == 1, id
    minima = [[r, c] for r in range(rows) for c in range(cols)
              if all(grid[r][c] < grid[nr][nc] for nr, nc in around(r, c, rows, cols))]
    assert len(minima) == 1, (id, minima)
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "findLocalMinimum", "args": [grid]}], "expected": minima}
    if explanation: t["explanation"] = explanation
    return t


def grown(rows, cols, span=10**9):
    """Values handed out in increasing order to a region growing from one random cell: every other
    cell touches the smaller cell it grew from, while single rows and columns stay bumpy."""
    vals = sorted(rng.sample(range(-span, span), rows * cols))
    grid = [[None] * cols for _ in range(rows)]
    frontier = [(rng.randrange(rows), rng.randrange(cols))]
    seen = {frontier[0]}
    for v in vals:
        k = rng.randrange(len(frontier))
        frontier[k], frontier[-1] = frontier[-1], frontier[k]
        r, c = frontier.pop()
        grid[r][c] = v
        for cell in around(r, c, rows, cols):
            if cell not in seen:
                seen.add(cell)
                frontier.append(cell)
    return grid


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
    case("s-grid", False, [[9, 8, 7], [5, 2, 6], [4, 1, 3]], "The 1 at row 2, column 1 is smaller than its neighbours 2, 4 and 3."),
    case("s-single", False, [[7]], "A single cell is always a local minimum."),
    case("s-row", False, [[4, 5, 6, 7, 8, 9]], "One row: the 4 at column 0 is smaller than its only neighbour, 5."),
    case("h-column", True, [[9], [8], [7], [6], [5]]),
    case("h-two-by-two", True, [[1, 2], [3, 4]]),
    case("h-corner-far", True, [[10, 9, 8], [9 + 10, 7, 6], [20, 21, 0]]),
    case("h-corridor-small", True, corridor(5, 6)),
]
for i, (r, c) in enumerate([(3, 7), (8, 2), (10, 10), (25, 40), (40, 25), (30, 30), (31, 64)]):
    tests.append(case(f"h-grown-{i}", True, grown(r, c)))
tests.append(case("h-grown-wide", True, grown(2, 300)))
tests.append(case("h-corridor-large", True, corridor(101, 101)))
tests.append(case("h-corridor-tall", True, corridor(151, 60)))
tests.append(case("h-grown-large", True, grown(90, 90, 10**5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
