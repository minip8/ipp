"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a grid of cells in which each piece is lowered one row at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

PICTURES = {"B": "## ##", "R": "####", "P": "# # # #", "T": "### .#.", "S": ".## ##.", "Z": "##. .##", "L": "#. #. ##", "J": ".# .# ##"}
CELLS = {s: [(y, x) for y, line in enumerate(reversed(p.split())) for x, c in enumerate(line) if c == "#"] for s, p in PICTURES.items()}
WIDTH = {s: 1 + max(x for _, x in cells) for s, cells in CELLS.items()}


def lowered(drops):
    grid = []  # the rows from the bottom up, each a list of ten cells
    for s, c in drops.split():
        cells = [(y, int(c) + x) for y, x in CELLS[s]]
        at = len(grid)
        while at > 0 and not any(at - 1 + y < len(grid) and grid[at - 1 + y][x] for y, x in cells): at -= 1
        while len(grid) < at + 1 + max(y for y, _ in cells): grid.append([False] * 10)
        for y, x in cells: grid[at + y][x] = True
        grid = [row for row in grid if not all(row)] if any(all(row) for row in grid[at:at + 4]) else grid
    return len(grid)


class Board:
    """Lands each piece by the highest cell of every column; used to choose the places of packed pieces."""
    def __init__(self):
        self.cols = [set() for _ in range(10)]  # heights of the foam cells of each column
        self.tops = [-1] * 10  # the highest of them
        self.cut = 0

    def landing(self, s, c):
        return max(self.tops[c + x] + 1 - y for y, x in CELLS[s])

    def drop(self, s, c):
        at = self.landing(s, c)
        for y, x in CELLS[s]: self.cols[c + x].add(at + y)
        cut = self.cut
        for h in range(at + 3, at - 1, -1):
            if all(h in col for col in self.cols):
                self.cut += 1
                self.cols = [{k - (k > h) for k in col if k != h} for col in self.cols]
        for x in range(10) if self.cut > cut else range(c, c + WIDTH[s]): self.tops[x] = max(self.cols[x], default=-1)


def case(id, hidden, drops, explanation=None, want=None, check=True):
    got = mod.Solution().finalHeight(drops)
    if check: assert got == lowered(drops), id
    assert want in (None, got), (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "finalHeight", "args": [drops]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    print(id, "pieces", len(drops.split()), "height", got)
    return t


def anywhere(rng, n, shapes="BRPTSZLJ"):
    return " ".join(s + str(rng.randint(0, 10 - WIDTH[s])) for s in rng.choices(shapes, k=n))


def packed(rng, n, shapes="BBRRPPTSZLJ", slip=0.05):
    """Mostly puts each piece where it lands lowest and leaves few gaps, so that many rows fill up."""
    board, out = Board(), []
    for s in rng.choices(shapes, k=n):
        def cost(c):
            at = board.landing(s, c)
            low = {}
            for y, x in CELLS[s]: low[x] = min(low.get(x, 9), y)
            gaps = sum(at + y - board.tops[c + x] - 1 for x, y in low.items())
            return at + 4 * gaps, rng.random()
        places = range(11 - WIDTH[s])
        c = rng.choice(places) if rng.random() < slip else min(places, key=cost)
        board.drop(s, c); out.append(s + str(c))
    return " ".join(out)


rng = random.Random(41)
tests = [
    case("s1", False, "R0 R4 B8", "The lowest row is full and is cut out; what is left of the block is one row high.", 1),
    case("s2", False, "B0 T1 Z7", "The wide row of T1 rests on the block, in the third row, and its stem hangs in the second row without touching the floor. Z7 lies on the floor and is two rows high.", 3),
    case("s3", False, "R0 R6 R3 B0 P2 B7 P9", "R3 lies on the two rods and covers the gap between them. P9 fills the second row, which is cut out. Columns 2 and 9 reached up to the fifth row, so now four rows are left.", 4),
    case("h-empty", True, "", want=0),
    case("h-one", True, "P9", want=4),
    case("h-four-rows-at-once", True, "B0 B0 B2 B2 B4 B4 B6 B6 P8 P9", want=0),
    case("h-gap-opens-again", True, "R0 R6 R3 B0 P2 B7 P9 P4 P5", want=3),
    case("h-rows-not-neighbours", True, "R0 R4 P8 T4 P7 R0 R0 P9", want=3),
    case("h-tower", True, " ".join(["P0"] * 300), want=1200),
    case("h-stairs", True, "S0 S1 S2 S3 S4 S5 S6 S7 Z7 Z6 Z5 Z4 Z3 Z2 Z1 Z0"),
    case("h-overhangs", True, "T0 T3 T6 L8 J0 T2 T5 J8 P9 R0 R4 P8 P9 R0 R4 B8"),
    case("h-rand-short", True, anywhere(rng, 25)),
    case("h-rand-anywhere", True, anywhere(rng, 400)),
    case("h-packed-short", True, packed(rng, 60, slip=0)),
    case("h-packed", True, packed(rng, 600, "BRP" * 6 + "TSZLJ")),
    case("h-packed-hooks", True, packed(rng, 500, "LJLJBRTSZ", 0.02)),
    case("h-deep-shaft", True, " ".join(["B0 B2 B4 B6 B0 B2 B4 B6 P8"] * 700 + ["P9"] * 650)),
    case("h-two-towers", True, " ".join(["P0"] * 5000 + ["P9"] * 5000), want=20000, check=False),
    case("h-large", True, anywhere(rng, 10**4)),
    case("h-large-packed", True, packed(rng, 6000, "BRP" * 4 + "TSZLJ", 0.02)),
]
for _ in range(3000):  # not written out: only compares the two versions
    drops = packed(rng, rng.randint(1, 40), slip=0.2)
    assert mod.Solution().finalHeight(drops) == lowered(drops), drops
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
