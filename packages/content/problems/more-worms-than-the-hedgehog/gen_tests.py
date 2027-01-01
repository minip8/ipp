"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against playing out every string of steps in small gardens."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

MOVES = [("D", 1, 0), ("L", 0, -1), ("R", 0, 1), ("U", -1, 0)]


def reach(garden, start):
    """Steps from `start` to every square that can be reached."""
    dist, edge = {start: 0}, [start]
    while edge:
        after = []
        for r, c in edge:
            for _, dr, dc in MOVES:
                to = (r + dr, c + dc)
                if 0 <= to[0] < len(garden) and 0 <= to[1] < len(garden[0]) and garden[to[0]][to[1]] != "#" and to not in dist:
                    dist[to] = dist[r, c] + 1
                    after.append(to)
        edge = after
    return dist


def find(garden, letter):
    return [(r, c) for r, row in enumerate(garden) for c, x in enumerate(row) if x == letter]


def hedgehog(garden, hog, worms, memo):
    if (hog, worms) not in memo:
        dist = reach(garden, hog)
        target = min(worms, key=lambda w: (dist[w], w))
        back = reach(garden, target)
        memo[hog, worms] = next((hog[0] + dr, hog[1] + dc) for _, dr, dc in MOVES
                                if back.get((hog[0] + dr, hog[1] + dc)) == back[hog] - 1)
    return memo[hog, worms]


def brute(garden):
    """All strings of one length at a time, in alphabetical order; None if there are too many."""
    worms = frozenset(find(garden, "w"))
    games, memo = [("", find(garden, "B")[0], find(garden, "H")[0], worms, 0, 0)], {}
    squares = reach(garden, games[0][1])
    while games:
        if len(games) > 20000: return None
        after, won = [], []
        for text, me, hog, left, mine, his in games:
            for name, dr, dc in MOVES:
                to = (me[0] + dr, me[1] + dc)
                if to not in squares: continue
                a, b, rest, hog_to = mine + (to in left), his, left - {to}, hog
                if rest:
                    hog_to = hedgehog(garden, hog, rest, memo)
                    b += hog_to in rest
                    rest -= {hog_to}
                if rest: after.append((text + name, to, hog_to, rest, a, b))
                elif a > b: won.append(text + name)
        if won: return min(won)
        games = after
    return ""


def check(garden):
    rows, cols = len(garden), len(garden[0])
    assert 1 <= rows <= 15 and 1 <= cols <= 15 and all(len(row) == cols and set(row) <= set(".#BHw") for row in garden)
    assert len(find(garden, "B")) == len(find(garden, "H")) == 1 and 1 <= len(find(garden, "w")) <= 6
    assert len(reach(garden, find(garden, "B")[0])) == rows * cols - len(find(garden, "#"))


def case(id, hidden, garden, explanation=None, small=True):
    check(garden)
    got = mod.Solution().winningSteps(list(garden))
    if small:
        want = brute(garden)
        assert want is not None and got == want, (id, got, want)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "winningSteps", "args": [garden]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, hedges, worms):
    """Hedges are only planted where they cut nothing off."""
    g = [["."] * cols for _ in range(rows)]
    for r, c in rng.sample([(r, c) for r in range(rows) for c in range(cols)], int(hedges * rows * cols)):
        g[r][c] = "#"
        free = [(a, b) for a in range(rows) for b in range(cols) if g[a][b] == "."]
        if len(free) < worms + 2 or len(reach(g, free[0])) < len(free): g[r][c] = "."
    free = [(a, b) for a in range(rows) for b in range(cols) if g[a][b] == "."]
    for (r, c), letter in zip(rng.sample(free, worms + 2), "BH" + "w" * worms): g[r][c] = letter
    return ["".join(row) for row in g]


rng = random.Random(40)
for _ in range(600):  # cross-check only
    g = rand(rng, rng.randint(2, 4), rng.randint(3, 5), rng.choice([0, 0.2, 0.35]), rng.randint(1, 4))
    check(g)
    want = brute(g)
    assert want is None or mod.Solution().winningSteps(list(g)) == want, g

serpent = ["..............."] * 15
for i in range(1, 15, 2):
    serpent[i] = ("#" * 14 + ".") if i % 4 == 1 else ("." + "#" * 14)
def plant(garden, **at):
    g = [list(row) for row in garden]
    for letter, cells in at.items():
        for r, c in cells: g[r][c] = letter
    return ["".join(row) for row in g]


tests = [
    case("s1", False, [".w..w", "B.H..", "...#."],
         "Played out in the table. `URRRR` also eats both worms in five steps, but `RURRR` comes first in the alphabet."),
    case("s2", False, ["w..H...Bww"],
         "You eat two worms with the first two steps. You must still step while the hedgehog walks to the last one, and it eats that worm after your third step. You win by 2 to 1."),
    case("s3", False, ["wH...Bw"], "You and the hedgehog get one worm each. That is not more."),
    case("h-one-step", True, ["HwB"]),
    case("h-too-late", True, ["Hw", "..", ".B"]),
    case("h-one-corridor", True, [".wwHwwwB"]),
    case("h-worm-choice", True, ["..w.B", "H....", "...w#", ".....", "w.#.."]),
    case("h-step-choice", True, [".B.w.", ".....", "..w..", "...H.", "...w."]),
    case("h-who-ate", True, ["w...", "w.BH", "w..."]),
    case("h-who-ate-2", True, [".Bw.H", ".ww#.", "w#.w#"]),
    case("h-hedgehog-place", True, ["Hw##", ".wBw", ".#.w", "w##."]),
    case("h-detour", True, ["ww.#w", ".w..B", "#w##H"]),
]
for i, (rows, cols, hedges, worms) in enumerate([(5, 5, 0.3, 4), (6, 6, 0.4, 3), (4, 7, 0.2, 5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, rows, cols, hedges, worms)))
for i, (hedges, worms) in enumerate([(0.15, 5), (0.35, 6), (0.5, 5)]):
    tests.append(case(f"h-garden-{i}", True, rand(rng, 15, 15, hedges, worms), small=False))
tests += [
    case("h-long-path", True, plant(serpent, B=[(6, 3)], H=[(8, 6)], w=[(0, 0), (4, 4), (10, 2), (14, 14), (2, 8)]), small=False),
    case("h-open", True, plant(["." * 15] * 15, B=[(0, 2)], H=[(1, 8)], w=[(3, 7), (4, 1), (8, 13), (12, 1), (14, 5), (14, 11)]), small=False),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
