"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the set of all cells where one can be at each minute, staying in place included."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(flats, height):
    cells = {(r, c): ch for r, row in enumerate(flats) for c, ch in enumerate(row) if ch != "#"}
    here = {p for p, ch in cells.items() if ch == "S"}
    for t in range(len(cells) + 1):  # an earliest arrival never needs more minutes than there are cells
        here = {(r, c) for r, c in here if height[r][c] > t}
        if any(cells[p] == "G" for p in here): return t
        here |= {(r + a, c + b) for r, c in here for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0)) if (r + a, c + b) in cells}
    return -1


def case(id, hidden, flats, height, explanation=None):
    got = mod.Solution().minutesToGate(list(flats), [list(h) for h in height])
    text = "".join(flats)
    assert text.count("S") == text.count("G") == 1 and {len(r) for r in flats} == {len(h) for h in height} == {len(flats[0])} and len(flats) == len(height), id
    if len(text) <= 1000: assert got == brute(flats, height), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "minutesToGate", "args": [flats, height]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def grid(rng, rows, cols, rocks, low, high, corners=False):
    """Heights are the distance from S plus something from low to high."""
    flats = [["#" if rng.random() < rocks else "." for _ in range(cols)] for _ in range(rows)]
    s, g = ((0, 0), (rows - 1, cols - 1)) if corners else [divmod(i, cols) for i in rng.sample(range(rows * cols), 2)]
    flats[s[0]][s[1]], flats[g[0]][g[1]] = "S", "G"
    height = [[max(0, abs(r - s[0]) + abs(c - s[1]) + rng.randint(low, high)) for c in range(cols)] for r in range(rows)]
    height[s[0]][s[1]] = max(1, height[s[0]][s[1]])
    return ["".join(row) for row in flats], height


def snake(rows, cols, spare):
    """One winding corridor; every cell stays dry for `spare` minutes after the walker gets to it."""
    flats, height, t = [], [], 0
    for r in range(rows):
        if r % 2: flats.append("#" * (cols - 1) + "." if r % 4 == 1 else "." + "#" * (cols - 1)); height.append([t + spare] * cols); t += 1
        else:
            flats.append("." * cols); row = list(range(t + spare, t + spare + cols)); t += cols
            height.append(row if r % 4 == 0 else row[::-1])
    flats[0] = "S" + flats[0][1:]
    flats[-1] = flats[-1][:-1] + "G" if rows % 4 == 1 else "G" + flats[-1][1:]
    return flats, height


rng = random.Random(3)
seen = []
for _ in range(1500):
    seen.append(case("check", True, *grid(rng, rng.randint(1, 5), rng.randint(2, 6), rng.choice([0, 0.2, 0.35]), rng.choice([-2, 0]), rng.choice([2, 4, 9])))["expected"][0])
assert min(seen.count(-1), len(seen) - seen.count(-1)) > 200
flats, height = ["S..G", ".#..", "...."], [[5, 4, 2, 9], [5, 0, 3, 8], [6, 6, 5, 7]]
late = snake(41, 40, 1)
late[1][-1][-1] -= 1
tests = [
    case("s1", False, flats, height, "The way around the rock takes 7 minutes, and the gate is above water until minute 9."),
    case("s2", False, flats, [[5, 4, 2, 7]] + height[1:], "The same flats with a lower gate. It goes under water at minute 7, and nobody can be there before that minute."),
    case("s3", False, ["G.S"], [[3, 2, 1]], "One step to the left at minute 1, where the height is 2, and the gate at minute 2, where it is 3."),
    case("h-start-under-water", True, ["SG"], [[0, 9]]),
    case("h-next-door", True, ["G", "S"], [[2], [1]]),
    case("h-gate-under-water", True, ["SG"], [[9, 1]]),
    case("h-behind-rocks", True, ["S#.", "##.", "..G"], [[10**9] * 3] * 3),
    case("h-no-water", True, ["..#G", ".#..", "S..#"], [[10**9] * 4] * 3),
    case("h-high-rocks", True, ["S.#", "#.#", "#.G"], [[1, 2, 99], [99, 3, 99], [99, 4, 5]]),
    case("h-snake-dry", True, *snake(41, 40, 1)),
    case("h-snake-late", True, *late),
]
for i, a in enumerate([(6, 7, 0.2, 0, 9), (15, 15, 0.25, 0, 20), (1, 200, 0, 1, 3), (30, 30, 0.1, -2, 12), (25, 40, 0.3, 0, 40), (25, 40, 0.2, 0, 30), (12, 12, 0.2, 0, 15)]):
    tests.append(case(f"h-rand-{i}", True, *grid(rng, *a, corners=i != 1)))
tests.append(case("h-open", True, *grid(rng, 100, 100, 0, 1, 9, corners=True)))
tests.append(case("h-large", True, *grid(random.Random(3), 140, 170, 0.25, -3, 60, corners=True)))
print({t["id"]: t["expected"][0] for t in tests})
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
