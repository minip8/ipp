"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against distances relaxed over the whole grid until nothing changes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(town, fees, homes):
    far = 10**9
    dist = {(r, c): 0 if ch == "B" else far for r, row in enumerate(town) for c, ch in enumerate(row) if ch != "#"}
    for _ in range(len(dist) + 1):
        new = {(r, c): min(d, *(dist.get(p, far) + 1 for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)))) for (r, c), d in dist.items()}
        if new == dist: break
        dist = new
    found = [dist.get((r, c), far) for r, c in homes]
    return [-1 if d >= far else (fees + [fees[-1]] * d)[d] for d in found]


def case(id, hidden, town, fees, homes, explanation=None):
    got = mod.Solution().deliveryFees(list(town), list(fees), [list(h) for h in homes])
    if len(town) * len(town[0]) <= 1000: assert got == brute(town, fees, homes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "deliveryFees", "args": [town, fees, homes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, walls, bakeries, n, fees):
    town = [[("#" if rng.random() < walls else ".") for _ in range(cols)] for _ in range(rows)]
    for _ in range(bakeries): town[rng.randrange(rows)][rng.randrange(cols)] = "B"
    homes = [[rng.randint(-1, rows), rng.randint(-1, cols)] if rng.random() < 0.2 else [rng.randrange(rows), rng.randrange(cols)] for _ in range(n)]
    return ["".join(r) for r in town], [rng.randint(0, 99) for _ in range(fees)], homes


rng = random.Random(155)
every = lambda rows, cols: [[r, c] for r in range(-1, rows + 1) for c in range(-1, cols + 1)]
snake = ["." * 15 if r % 2 == 0 else ("#" * 14 + "." if r % 4 == 1 else "." + "#" * 14) for r in range(15)]
tests = [
    case("s1", False, ["B..#.", "##.##", "....B"], [1, 5, 8], [[0, 2], [2, 3], [2, 0], [0, 4], [0, 3], [3, 1]],
         "The walks have 2, 1 and 4 steps, and 4 is past the end of the table. The other three are cut off, a wall and outside the grid."),
    case("s2", False, ["B....B"], [0, 9, 4], [[0, 1], [0, 2], [0, 3], [0, 5], [0, 2]],
         "The walks have 1, 2, 2, 0 and 2 steps. The first home pays 9, for the nearest bakery, although other walks would cost less."),
    case("s3", False, ["...", ".#.", "..."], [3], [[0, 0], [1, 1]], "There is no bakery."),
    case("h-one-cell", True, ["B"], [7], [[0, 0], [0, 1], [-1, 0], [0, -1], [1, 0], [10**9, -10**9]]),
    case("h-negative", True, ["..B", "...", "B.."], [0, 1, 2, 3], every(3, 3)),
    case("h-walk-round", True, ["B#...", ".#.#.", ".#.#.", "...#."], list(range(10, 30)), every(4, 5)),
    case("h-snake", True, ["B" + snake[0][1:]] + snake[1:], list(range(100)), every(15, 15)),
    case("h-all-bakeries", True, ["BBB", "BBB"], [4, 5], every(2, 3)),
    case("h-column", True, ["."] * 40 + ["B"] + ["."] * 20 + ["#", "."], list(range(0, 90, 3)), every(63, 1)),
]
for i, a in enumerate([(4, 5, 0.3, 1, 20, 3), (10, 10, 0.35, 2, 60, 8), (20, 30, 0.3, 3, 200, 15), (30, 30, 0.42, 20, 300, 4)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-many-bakeries", True, *rand(rng, 120, 200, 0.1, 9000, 500, 3)))
tests.append(case("h-large", True, *rand(rng, 316, 316, 0.2, 2, 3500, 400)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
