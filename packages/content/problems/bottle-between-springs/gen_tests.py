"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over (cell, water left) for each bottle size that a binary search asks for."""
import heapq, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def cells_of(grid):
    return {(r, c): ch for r, row in enumerate(grid) for c, ch in enumerate(row) if ch != "#"}


def hike(cells, bottle):
    """(stops, steps) of the best route with this bottle, or None."""
    start = next(p for p in cells if cells[p] == "A")
    heap, seen = [(0, 0, start, bottle)], set()
    while heap:
        stops, steps, (r, c), water = heapq.heappop(heap)
        if cells[r, c] == "B": return stops, steps
        if ((r, c), water) in seen or not water: continue
        seen.add(((r, c), water))
        for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if p in cells:
                spring = cells[p] == "o"
                heapq.heappush(heap, (stops + spring, steps + 1, p, bottle if spring else water - 1))
    return None


def brute(grid):
    cells = cells_of(grid)
    best = hike(cells, len(cells))
    if not best: return [-1, -1, -1]
    low, high = 1, len(cells)
    while low < high:
        mid = (low + high) // 2
        got = hike(cells, mid)
        if got and got[0] == best[0]: high = mid
        else: low = mid + 1
    return [best[0], low, hike(cells, low)[1]]


def one_best_per_spring(grid):
    """The wrong solution that keeps only the best (stops, longest leg, steps) per spring."""
    cells = cells_of(grid)
    heap, seen = [(0, 0, 0, next(p for p in cells if cells[p] == "A"))], set()
    while heap:
        stops, longest, steps, place = heapq.heappop(heap)
        if cells[place] == "B": return [stops, longest, steps]
        if place in seen: continue
        seen.add(place)
        dist, queue = {place: 0}, [place]
        for r, c in queue:
            if cells[r, c] in "oB" and (r, c) != place:
                heapq.heappush(heap, (stops + (cells[r, c] == "o"), max(longest, dist[r, c]), steps + dist[r, c], (r, c)))
                continue
            for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if p in cells and p not in dist:
                    dist[p] = dist[r, c] + 1
                    queue.append(p)
    return [-1, -1, -1]


def case(id, hidden, grid, explanation=None):
    assert 1 <= len(grid) <= 30 and 1 <= len(grid[0]) <= 30 and {len(row) for row in grid} == {len(grid[0])}, id
    text = "".join(grid)
    assert set(text) <= set("AB.#o") and text.count("A") == text.count("B") == 1 and text.count("o") <= 50, id
    got = mod.Solution().planHike(list(grid))
    if len(text) <= 150: assert got == brute(grid), (id, got, brute(grid))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "planHike", "args": [grid]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, rocks, springs):
    spots = rng.sample(range(rows * cols), 2 + springs + rocks)
    cells = ["."] * (rows * cols)
    for i, spot in enumerate(spots):
        cells[spot] = "A" if i == 0 else "B" if i == 1 else "o" if i < 2 + springs else "#"
    return ["".join(cells[r * cols:(r + 1) * cols]) for r in range(rows)]


def walls(rng, rows, cols, at, gaps):
    """Walls of rock in the columns `at`, which can only be crossed at springs."""
    cells = [["."] * cols for _ in range(rows)]
    for c in at:
        for r in range(rows): cells[r][c] = "#"
        for r in rng.sample(range(rows), gaps): cells[r][c] = "o"
    cells[rng.randrange(rows)][rng.randrange(at[0])] = "A"
    cells[rng.randrange(rows)][cols - 1] = "B"
    return ["".join(row) for row in cells]


def snake(size):
    """One corridor through the whole map."""
    cells = [["."] * size if r % 2 == 0 else ["#"] * size for r in range(size)]
    for r in range(1, size, 2): cells[r][size - 1 if r % 4 == 1 else 0] = "."
    cells[0][0] = "A"
    last = size - 1 if size % 2 else size - 2
    cells[last][size - 1 if last % 4 == 0 else 0] = "B"
    return ["".join(row) for row in cells]


rng = random.Random(77)
for _ in range(3000):  # thousands of small maps against the brute force, before any is written
    r, c = rng.randint(1, 5), rng.randint(2, 6)
    free = r * c - 2
    springs = rng.randint(0, min(free, 6))
    case("small", True, rand(rng, r, c, rng.randint(0, (free - springs) * 2 // 3), springs))
traps = []
for _ in range(2000):
    grid = walls(rng, rng.randint(6, 9), 14, [3, 4 + rng.randint(1, 4), 10], 2)
    if len(traps) < 3 and one_best_per_spring(grid) != mod.Solution().planHike(grid): traps.append(grid)
assert len(traps) == 3

tests = [
    case("s1", False, ["..Ao....", "...#....", "...#....", "...#...B", "...o...."],
         "One stop is needed either way. The lower spring is 5 steps from the start and 5 from the hut, so 5 cups are enough. The upper one would need 7."),
    case("s2", False, ["A.o.B", "....."], "The straight route is 4 steps long but enters the spring. Walking around it takes 6 steps without a stop, and no stops come first."),
    case("s3", False, ["A.#.o", "..#.B"], "The rock separates the start from the hut, so no bottle is large enough."),
    case("h-next-door", True, ["AB"]),
    case("h-column", True, ["A", "o", "o", ".", ".", "o", "B"]),
    case("h-spring-out-of-reach", True, ["A.#o", "..##", "...B"]),
    case("h-same-bottle-fewer-steps", True, ["..Ao..", "...#..", "...#..", "...#.B", "...o.."]),
]
tests += [case(f"h-legs-{i}", True, grid) for i, grid in enumerate(traps)]
tests += [case(f"h-rand-{i}", True, rand(rng, *a)) for i, a in enumerate([(6, 6, 14, 5), (10, 10, 28, 8), (10, 15, 40, 12), (12, 12, 40, 20)])]
tests.append(case("h-snake", True, snake(30)))
tests.append(case("h-open", True, rand(rng, 30, 30, 0, 50)))
tests.append(case("h-rocky", True, rand(rng, 30, 30, 300, 50)))
tests.append(case("h-walls", True, walls(rng, 30, 30, range(2, 29, 3), 5)))
tests.append(case("h-walls-close", True, walls(rng, 30, 28, sorted(rng.sample(range(1, 27, 2), 10)), 5)))
tests.append(case("h-corridor-of-springs", True, ["A" + "o" * 28 + ".", "#" * 29 + ".", "B" + "o" * 22 + "." * 7]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
