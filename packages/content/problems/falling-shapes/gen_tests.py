"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against
a model that keeps the settled cells as a set and turns the square of text itself."""
import copy, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Brute:
    def __init__(self, rows, cols):
        self.rows, self.cols, self.done, self.now, self.over = rows, cols, set(), None, False

    def at(self, now):
        shape, top, left = now
        return {(top + r, left + c) for r in range(len(shape)) for c in range(len(shape)) if shape[r][c] == "#"}

    def attempt(self, now):
        inside = {(r, c) for r in range(self.rows) for c in range(self.cols)}
        if self.at(now) <= inside - self.done:
            self.now = now
            return True
        return False

    def spawn(self, shape):
        if self.over or self.now: return False
        self.over = not self.attempt((shape, 0, (self.cols - len(shape)) // 2))
        return not self.over

    def shift(self, dc): return bool(self.now) and self.attempt((self.now[0], self.now[1], self.now[2] + dc))

    def turn(self): return bool(self.now) and self.attempt((["".join(x) for x in zip(*self.now[0][::-1])], *self.now[1:]))

    def step(self):
        if not self.now: return False
        if self.attempt((self.now[0], self.now[1] + 1, self.now[2])): return True
        self.land()
        return False

    def drop(self):
        if not self.now: return 0
        for _ in range(self.rows):
            if not self.attempt((self.now[0], self.now[1] + 1, self.now[2])): break
        return self.land()

    def land(self):
        self.done |= self.at(self.now)
        self.now = None
        full = [r for r in range(self.rows) if sum(y == r for y, _ in self.done) == self.cols]
        self.done = {(r + sum(f > r for f in full), c) for r, c in self.done if r not in full}
        return len(full)

    def screen(self):
        live = self.at(self.now) if self.now else set()
        return ["".join("#" if (r, c) in self.done else "o" if (r, c) in live else "." for c in range(self.cols)) for r in range(self.rows)]


def case(id, hidden, rows, cols, calls, explanation=None):
    a, b = mod.FallingShapes(rows, cols), Brute(rows, cols)
    got = [getattr(a, m)(*args) for m, *args in calls]
    assert got == [getattr(b, m)(*args) for m, *args in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [rows, cols], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


LINE, BEND, SQUARE, STEPS = ["....", "####", "....", "...."], ["#..", "###", "..."], ["##", "##"], [".##", "##.", "..."]
TEE, DOT = [".#.", "###", "..."], ["#"]
POOL = [LINE, BEND, SQUARE, STEPS, TEE, DOT]


def mess(rows):
    """How badly packed a board is: cells high up and empty cells below others count against it."""
    bad = 0
    for column in zip(*rows):
        top = column.index("#") if "#" in column else len(column)
        bad += (len(column) - top) ** 2 + 12 * column[top:].count(".")
    return bad


def plan(game, cols):
    """The turns and shifts after which the falling shape packs best."""
    best = None
    for turns in range(4):
        for dc in range(-(cols // 2) - 1, cols // 2 + 2):
            g = copy.copy(game)
            g.settled = [line[:] for line in game.settled]
            moves = [("turn",)] * turns + [("shift", 1 if dc > 0 else -1)] * abs(dc)
            for m, *args in moves: getattr(g, m)(*args)
            g.drop()
            score = mess(g.screen())
            if best is None or score < best[0]: best = (score, moves)
    return best[1]


def play(rng, rows, cols, n, odd=0.0, careless=0.3, show=0.1):
    """A game of about n calls. A careless turn is a random one; the others keep the board low."""
    pool = [s for s in POOL if len(s) <= min(rows, cols)]
    game, calls, done = mod.FallingShapes(rows, cols), [], 0
    for _ in range(n):
        shape = rng.choice(pool)
        if rng.random() < odd:
            k = rng.randint(1, min(5, rows, cols))
            cells = [[rng.choice(".#") for _ in range(k)] for _ in range(k)]
            cells[rng.randrange(k)][rng.randrange(k)] = "#"
            shape = ["".join(line) for line in cells]
        calls.append(("spawn", shape))
        if game.over or not game.spawn(shape): done += 1
        elif rng.random() < careless:
            calls += [("turn",)] * rng.randint(0, 3) + [("step",)] * rng.randint(0, 3)
            calls += [("shift", rng.choice([-1, 1]))] * rng.randint(0, cols // 2 + 1) + [("turn",)] * rng.randint(0, 1)
        else: calls += plan(game, cols)
        if rng.random() < show: calls.append(("screen",))
        calls += [("step",)] * rows if rng.random() < 0.1 else [("drop",)]
        if rng.random() < show: calls.append(("screen",))
        game = mod.FallingShapes(rows, cols)
        for m, *args in calls: getattr(game, m)(*args)
        if len(calls) >= n or done == 2: break
    return rows, cols, calls + [("screen",)]


rng = random.Random(41)
fill = []  # a narrow well that never ends: bars laid flat, two to a row
for i in range(330): fill += [("spawn", LINE)] + [("shift", -1 if i % 2 else 1)] * 2 + [("drop",)]
tests = [
    case("s1", False, 4, 4, [("spawn", ["#.", "##"]), ("screen",), ("turn",), ("screen",), ("shift", -1), ("shift", -1), ("drop",), ("screen",)],
         "The shape turns inside its 2 x 2 square, moves to the left edge, cannot go further, and lands on the bottom row."),
    case("s2", False, 3, 2, [("spawn", ["#"]), ("drop",), ("spawn", ["##", ".#"]), ("screen",), ("step",), ("screen",), ("step",), ("screen",)],
         "The second shape moves down once. It then cannot move, settles, and both rows that it completes disappear."),
    case("s3", False, 2, 3, [("shift", 1), ("spawn", ["##", "##"]), ("spawn", ["#"]), ("drop",), ("spawn", ["#"]), ("spawn", ["##", ".."]), ("screen",), ("drop",)],
         "The first shape fills columns 0 and 1. The single cell would appear in column 1, which is taken, so the game is over and the last shape does not appear either."),
    case("h-nothing-falling", True, 3, 3, [("shift", -1), ("turn",), ("step",), ("drop",), ("screen",), ("spawn", DOT), ("drop",), ("turn",), ("step",), ("drop",), ("screen",)]),
    case("h-one-cell-board", True, 1, 1, [("spawn", DOT), ("screen",), ("shift", 1), ("turn",), ("step",), ("screen",), ("spawn", DOT), ("drop",), ("screen",)]),
    case("h-square-sticks-out", True, 6, 5, [("spawn", LINE), ("turn",), ("shift", 1), ("shift", 1), ("shift", 1), ("turn",), ("screen",), ("shift", -1), ("shift", -1), ("shift", -1), ("shift", -1), ("shift", -1), ("screen",), ("turn",), ("drop",), ("screen",)]),
    case("h-four-turns", True, 5, 5, [("spawn", BEND)] + [("turn",), ("screen",)] * 4 + [("step",), ("screen",)]),
    case("h-rows-apart", True, 6, 3, [("spawn", ["##.", "#..", "##."]), ("drop",), ("spawn", DOT), ("drop",), ("screen",), ("spawn", ["..#", "...", "..#"]), ("drop",), ("screen",)]),
    case("h-no-chain", True, 5, 3, [("spawn", ["#..", "...", "..."]), ("drop",), ("spawn", [".##", "###", "..."]), ("drop",), ("screen",), ("spawn", DOT), ("drop",), ("screen",)]),
    case("h-over", True, 4, 4, [("spawn", SQUARE), ("drop",), ("spawn", SQUARE), ("drop",), ("spawn", DOT), ("shift", 1), ("turn",), ("step",), ("drop",), ("spawn", ["#.", ".."]), ("screen",)]),
    case("h-spawn-over-settled-gap", True, 3, 3, [("spawn", ["#..", "#..", "#.."]), ("drop",), ("spawn", [".#.", ".##", "..."]), ("screen",), ("turn",), ("shift", -1), ("turn",), ("screen",), ("drop",), ("screen",)]),
]
for i, a in enumerate([(5, 4, 60, 0, 0.5, 0.5), (8, 6, 150, 0.1, 0.1, 0.3), (12, 5, 300, 0, 0.03), (20, 10, 500, 0, 0.05), (16, 7, 400, 0.1, 0.05), (30, 20, 400, 1, 0.5, 0.05)]):
    tests.append(case(f"h-rand-{i}", True, *play(rng, *a)))
tests.append(case("h-long-game", True, 30, 8, fill + [("screen",)]))
for i in range(300):
    case("check", True, *play(rng, rng.randint(1, 8), rng.randint(1, 8), 40, 0.4, 0.2 if i % 5 == 0 else 1, 0.5))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests; rows removed by drops:", [sum(e for c, e in zip(t["calls"], t["expected"]) if c["method"] == "drop") for t in tests])
