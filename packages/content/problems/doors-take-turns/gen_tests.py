"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the set of rooms that can be occupied, recomputed minute by minute."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(rooms):
    open_rooms = {(r, c) for r, row in enumerate(rooms) for c, x in enumerate(row) if x == "."}
    goal = (len(rooms) - 1, len(rooms[0]) - 1)
    can_be = {(0, 0)}
    for minute in range(2 * len(open_rooms) + 1):
        if goal in can_be: return minute
        moves = [(0, -1), (0, 1)] if minute % 2 else [(-1, 0), (1, 0)]
        can_be = can_be | {(r + dr, c + dc) for r, c in can_be for dr, dc in moves} & open_rooms
    return -1


def case(id, hidden, rooms, explanation=None):
    assert rooms and rooms[0] and len(rooms) * len(rooms[0]) <= 4 * 10**4, id
    assert all(len(row) == len(rooms[0]) and set(row) <= set(".#") for row in rooms), id
    assert rooms[0][0] == rooms[-1][-1] == ".", id
    got = mod.Solution().firstMinute(list(rooms))
    if len(rooms) * len(rooms[0]) <= 900: assert got == brute(rooms), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "firstMinute", "args": [rooms]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, closed):
    grid = [["#" if rng.random() < closed else "." for _ in range(cols)] for _ in range(rows)]
    grid[0][0] = grid[-1][-1] = "."
    return ["".join(row) for row in grid]


def snake(rows, cols):
    """Full rows joined by one open room, at the right and the left end in turn."""
    gaps = ["#" * (cols - 1) + ".", "." + "#" * (cols - 1)]
    return ["." * cols if r % 2 == 0 else gaps[r // 2 % 2] for r in range(rows)]


def reachable(rng, rows, cols, closed):
    for _ in range(50):
        rooms = rand(rng, rows, cols, closed)
        if mod.Solution().firstMinute(rooms) != -1: return rooms
    raise AssertionError("no reachable grid")


rng = random.Random(11)
tests = [
    case("s1", False, ["...#", ".#..", "...."], "As in the table: two minutes of staying and five doors."),
    case("s2", False, ["..#.", ".#..", "#..."], "Only three rooms can ever be visited, and the bottom-right one is not among them."),
    case("s3", False, ["..."], "Stay, right, stay, right: the doors to the sides are only open in minutes 1 and 3."),
    case("h-one-room", True, ["."]),
    case("h-column", True, ["."] * 6),
    case("h-stairs", True, [".####", "..###", "#..##", "##..#", "###.."]),
    case("h-stairs-wrong-foot", True, ["..###", "#..##", "##..#", "###..", "####."]),
    case("h-open", True, ["." * 9] * 6),
    case("h-back-up", True, [".#...", ".#.#.", ".#.#.", "...#."]),
    case("h-snake", True, snake(13, 9)),
]
# The comparison with the brute force runs on many more grids than are kept as tests.
for i in range(400): case(f"check-{i}", True, rand(rng, rng.randint(1, 6), rng.randint(1, 6), rng.choice([0.1, 0.25, 0.4])))
for i, (rows, cols, closed) in enumerate([(5, 5, 0.3), (8, 12, 0.3), (20, 20, 0.35), (30, 30, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, reachable(rng, rows, cols, closed)))
tests.append(case("h-blocked-end", True, ["." * 40] * 38 + ["." * 38 + "##", "." * 38 + "#."]))
tests.append(case("h-large", True, reachable(rng, 200, 200, 0.33)))
tests.append(case("h-large-snake", True, snake(199, 200)))
assert tests[0]["expected"] == [7] and tests[1]["expected"] == [-1] and tests[2]["expected"] == [4]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
