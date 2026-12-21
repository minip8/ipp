"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Dijkstra with a heap."""
import json, random, importlib.util, pathlib, heapq

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def dijkstra(grid):
    m, n = len(grid), len(grid[0])
    dist = {(0, 0): 0}; pq = [(0, 0, 0)]
    while pq:
        d, r, c = heapq.heappop(pq)
        if d > dist[(r, c)]: continue
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < m and 0 <= nc < n:
                nd = d + grid[nr][nc]
                if nd < dist.get((nr, nc), 1 << 60):
                    dist[(nr, nc)] = nd; heapq.heappush(pq, (nd, nr, nc))
    return dist[(m - 1, n - 1)]


def case(id, hidden, grid, explanation=None):
    got = mod.Solution().fewestWalls([list(r) for r in grid])
    assert got == dijkstra(grid), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestWalls", "args": [grid]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, m, n, p):
    g = [[1 if rng.random() < p else 0 for _ in range(n)] for _ in range(m)]
    g[0][0] = g[-1][-1] = 0
    return g


def spiral_trap(m, n):
    """Open rows joined at alternating ends by single gaps: a long winding route needs no wall,
    so a search that minimises steps (cutting through walls) gives the wrong answer."""
    g = [[1 if r % 2 else 0 for _ in range(n)] for r in range(m)]
    for r in range(1, m, 2):
        g[r][n - 1 if (r // 2) % 2 == 0 else 0] = 0
    g[0][0] = g[-1][-1] = 0
    return g


rng = random.Random(79)
tests = [
    case("s1", False, [[0, 1, 1], [1, 1, 0], [1, 1, 0]], "Break (0, 1) and (0, 2)."),
    case("s2", False, [[0, 1, 0, 0, 0], [0, 1, 0, 1, 0], [0, 0, 0, 1, 0]], "A winding open path exists: no wall needs breaking."),
    case("s3", False, [[0]], "Already at the end."),
    case("h-one-row", True, [[0, 1, 1, 0, 1, 0]]),
    case("h-one-column", True, [[0], [1], [1], [0]]),
    case("h-all-walls", True, [[0] + [1] * 9] + [[1] * 10 for _ in range(8)] + [[1] * 9 + [0]]),
    case("h-winding-open-path", True, spiral_trap(9, 9)),
]
for i, (m, n, p) in enumerate([(5, 5, 0.4), (10, 20, 0.5), (40, 40, 0.3), (60, 30, 0.7)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, m, n, p)))
tests.append(case("h-large", True, rand(rng, 300, 300, 0.45)))
tests.append(case("h-large-winding-open-path", True, spiral_trap(301, 100)))
tests.append(case("h-large-thin", True, rand(rng, 2, 25000, 0.5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
