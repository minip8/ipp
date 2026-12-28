"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every string of commands in order on small caves."""
import itertools, json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

MOVES = {"U": (-1, 0), "D": (1, 0), "L": (0, -1), "R": (0, 1)}


def cells(cave, kinds):
    return {(r, c) for r, row in enumerate(cave) for c, ch in enumerate(row) if ch in kinds}


def works(cave, s):
    free = cells(cave, ".E")
    for r, c in cells(cave, "."):
        for m in s:
            if (r + MOVES[m][0], c + MOVES[m][1]) in free: r, c = r + MOVES[m][0], c + MOVES[m][1]
            if cave[r][c] == "E": break
        else: return False
    return True


def solvable(cave):
    seen = cells(cave, "E"); todo = list(seen)
    for r, c in todo:
        for a, b in MOVES.values():
            p = (r + a, c + b)
            if p in cells(cave, ".") and p not in seen: seen.add(p); todo.append(p)
    return len(seen) == len(cells(cave, ".E"))


def case(id, hidden, cave, explanation=None):
    assert solvable(cave) and len(cells(cave, "E")) == 1, id
    got = mod.Solution().commands(list(cave))
    assert not cells(cave, ".") or works(cave, got), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "commands", "args": [cave]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, R, C, rock):
    for _ in range(1000):
        g = [["#" if rng.random() < rock else "." for _ in range(C)] for _ in range(R)]
        g[rng.randrange(R)][rng.randrange(C)] = "E"
        g = ["".join(row) for row in g]
        if solvable(g): return g
    raise ValueError("no solvable cave")


rng = random.Random(3)
checked = 0
for _ in range(400):
    g = rand(rng, rng.randint(1, 3), rng.randint(1, 4), rng.choice([0, 0.2, 0.4]))
    got = mod.Solution().commands(g)
    if cells(g, ".") and len(got) <= 5:
        first = next("".join(s) for k in range(1, 6) for s in itertools.product("DLRU", repeat=k) if works(g, s))
        assert got == first, (g, got, first)
        checked += 1
assert checked > 150

tests = [
    case("s1", False, [".E.", ".#."], "As in the table: from every floor cell the rover is on the lift after at most three commands."),
    case("s2", False, ["E...."], "The cell at the far end needs four moves to the left. From nearer cells the rover arrives earlier and ignores the rest."),
    case("s3", False, ["..", ".E"], "DR works from all three cells: the top left needs both moves, the top right only D and the bottom left only R. RD works too but comes later in the alphabet."),
    case("h-no-floor", True, ["#E#"]),
    case("h-only-lift", True, ["E"]),
    case("h-one-floor", True, ["#.", "#E"]),
    case("h-middle", True, ["..E.."]),
    case("h-column", True, [".", ".", ".", "E", "."]),
    case("h-open", True, [".....", ".....", "..E..", ".....", "....."]),
    case("h-spiral", True, [".....", ".###.", ".#E#.", ".#...", ".####"]),
    case("h-comb", True, ["E....", ".#.#.", ".#.#.", ".#.#.", ".#.#."]),
    case("h-rooms", True, ["..#..", "..#..", "..E..", "..#..", "..#.."]),
    case("h-snake", True, [".....", "####.", ".....", ".####", "....E"]),
]
for i, (R, C, p) in enumerate([(3, 4, 0.2), (4, 4, 0.2), (4, 5, 0.25), (5, 5, 0.1), (5, 5, 0.2), (5, 5, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, R, C, p)))
for i, p in enumerate([0.1, 0.25]):  # the longest answer among many caves
    caves = [rand(rng, 5, 5, p) for _ in range(250)]
    tests.append(case(f"h-long-{i}", True, max(caves, key=lambda g: len(mod.Solution().commands(g)))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", checked, "checked")
for t in tests:
    s = time.time(); mod.Solution().commands(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
