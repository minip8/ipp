"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search for a line anywhere on the board after every move."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(width, height, n, drops):
    cells, out, turn, over = {1: set(), 2: set()}, [], 0, False
    for c in drops:
        r = sum(x == c for p in (1, 2) for x, _ in cells[p])
        if over or (width > 0 and c not in range(width)) or (height > 0 and r >= height):
            out.append("illegal"); continue
        mine = cells[turn % 2 + 1]; mine.add((c, r)); turn += 1
        if any(all((x + i * dx, y + i * dy) in mine for i in range(n)) for x, y in mine for dx, dy in ((1, 0), (0, 1), (1, 1), (1, -1))):
            out.append("win"); over = True
        elif turn == width * height: out.append("draw"); over = True
        else: out.append("ok")
    return out


def case(id, hidden, width, height, n, drops, explanation=None):
    o = mod.DiscGame(width, height, n)
    got = [o.drop(c) for c in drops]
    if len(drops) <= 200: assert got == brute(width, height, n, drops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [width, height, n], "calls": [{"method": "drop", "args": [c]} for c in drops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def until(rng, ends, width, height, n, lo, hi, full=False):
    """The first random game that ends as asked, on a full board if `full`, with a few drops after the end."""
    for _ in range(5000):
        o, drops, got = mod.DiscGame(width, height, n), [], []
        for _ in range(150):
            drops.append(rng.randint(lo, hi)); got.append(o.drop(drops[-1]))
            if got[-1] in ("win", "draw"): break
        if got[-1] == ends and (not full or len(got) - got.count("illegal") == width * height):
            return width, height, n, drops + [rng.randint(lo, hi) for _ in range(3)]
    raise AssertionError("no such game")


def rand(rng, lo, hi, count):
    return [rng.randint(lo, hi) for _ in range(count)]


rng = random.Random(516)
tests = [
    case("s1", False, 0, 2, 3, [-1, -1, -1, 1, 7, 0, 3], "The illegal drop does not use up a turn, so player 1 drops into columns -1, 1 and then 0, which closes the gap."),
    case("s2", False, 2, 2, 3, [0, 2, 1, 1, 0, 0], "There is no column 2. No line of three fits on this board, and the fourth disc fills it."),
    case("s3", False, 4, 0, 3, [0, 1, 1, 2, 0, 2, 2], "Player 1 has the lowest disc in column 0, the second in column 1 and the third in column 2: a diagonal."),
    case("h-one", True, 0, 0, 1, [-10**9, 5]),
    case("h-single-cell", True, 1, 1, 2, [1, -1, 0, 0]),
    case("h-longer-line", True, 0, 0, 4, [0, 0, 1, 1, 2, 2, 4, 4, 5, 5, 6, 6, 3, 3]),
    case("h-column", True, 0, 0, 4, [10**9, -10**9] * 4),
    case("h-falling-diagonal", True, 0, 0, 3, [2, 1, 1, 0, 5, 0, 0, 0]),
    case("h-gaps", True, 0, 0, 3, [0, 9, 1, 9, 3, 2, 5, 7, 6]),
    case("h-classic-win", True, *until(rng, "win", 7, 6, 4, -1, 7)),
    case("h-classic-draw", True, *until(rng, "draw", 7, 6, 4, -1, 7)),
    case("h-last-disc-wins", True, *until(rng, "win", 3, 3, 3, 0, 2, full=True)),
    case("h-no-sides", True, *until(rng, "win", 0, 3, 4, -4, 4)),
    case("h-no-top", True, *until(rng, "win", 6, 0, 5, 0, 5)),
    case("h-wide-and-low", True, *until(rng, "draw", 12, 2, 5, 0, 11)),
    case("h-huge-board", True, 10**5, 10**5, 15, rand(rng, 10**5 - 12, 10**5 + 1, 90) + rand(rng, -2, 10, 90)),
    case("h-large", True, 0, 0, 20, rand(rng, -25, 25, 2800)),
    case("h-large-tall", True, 1, 10**5, 2, [0] * 1500),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
