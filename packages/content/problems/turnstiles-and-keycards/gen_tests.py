"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every order in which keycards can be fetched, with a plain search for each leg."""
import json, random, importlib.util, pathlib
from collections import deque

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

WAYS = {"^": (-1, 0), "v": (1, 0), "<": (0, -1), ">": (0, 1)}


def brute(plan):
    """Legs S -> keycard -> ... -> X; a keycard only counts once it is the end of a leg."""
    cells = {(r, c): ch for r, row in enumerate(plan) for c, ch in enumerate(row) if ch != "#"}
    start = next(p for p, ch in cells.items() if ch == "S")
    stops = {p for p, ch in cells.items() if ch in "abcdefX"}
    known = {}

    def leg(source, held):
        if (source, held) not in known:
            dist, q = {source: 0}, deque([source])
            while q:
                p = q.popleft()
                for w in WAYS.values():
                    t = (p[0] + w[0], p[1] + w[1])
                    if t not in cells or t in dist: continue
                    if WAYS.get(cells[p], w) != w or WAYS.get(cells[t], w) != w: continue
                    if cells[t] in "ABCDEF" and cells[t].lower() not in held: continue
                    dist[t] = dist[p] + 1; q.append(t)
            known[source, held] = {p: d for p, d in dist.items() if p in stops}
        return known[source, held]

    best, todo = None, [(start, frozenset(), 0)]
    while todo:
        p, held, d = todo.pop()
        for t, more in leg(p, held).items():
            if cells[t] == "X": best = min(best or d + more, d + more)
            elif cells[t] not in held: todo.append((t, held | {cells[t]}, d + more))
    return best or -1


def solve(plan):
    got = mod.Solution().fewestSteps(list(plan))
    if sum(ch in "abcdef" for row in plan for ch in row) <= 6: assert got == brute(plan), plan
    return got


def case(id, hidden, plan, explanation=None, want=None):
    got = solve(plan)
    assert want is None or got == want, (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestSteps", "args": [plan]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, cards, walls, stiles):
    """Random floor with one keycard of each of the first `cards` letters and up to two doors of each."""
    g = [["#" if rng.random() < walls else rng.choice("<>^v") if rng.random() < stiles else "." for _ in range(cols)] for _ in range(rows)]
    things = "SX" + "abcdef"[:cards] + "ABCDEF"[:cards] + "".join(ch for ch in "ABCDEF"[:cards] if rng.random() < 0.5)
    for (r, c), ch in zip(rng.sample([(r, c) for r in range(rows) for c in range(cols)], len(things)), things): g[r][c] = ch
    return ["".join(row) for row in g]


def floors(rng, walls, stiles):
    """Seven rooms of three rows below each other, a door between neighbours, and the keycard of each door in
    some room above it."""
    g = [["#" if rng.random() < walls else rng.choice("<>^v") if rng.random() < stiles else "." for _ in range(30)] for _ in range(27)]
    letters = rng.sample("ABCDEF", 6)
    for i, door in enumerate(letters):
        g[4 * i + 3] = ["#"] * 30
        g[4 * i + 3][rng.randrange(30)] = door
        g[4 * rng.randint(0, i) + rng.randrange(3)][rng.randrange(30)] = door.lower()
    g[0][rng.randrange(30)], g[26][rng.randrange(30)] = "S", "X"
    return ["".join(row) for row in g]


def solvable(make, least):
    for _ in range(3000):
        plan = make()
        flat = "".join(plan)
        if flat.count("S") == 1 and flat.count("X") == 1 and mod.Solution().fewestSteps(plan) >= least: return plan
    raise AssertionError("no plan found")


rng = random.Random(22)
for _ in range(1500): solve(rand(rng, rng.randint(3, 5), rng.randint(5, 6), rng.randint(0, 3), 0.2, 0.25) if rng.random() < 0.9 else rand(rng, 6, 6, 4, 0.1, 0.1))

hall = ["." * 30 for _ in range(30)]
def put(rows, *things):
    g = [list(row) for row in rows]
    for r, c, ch in things: g[r][c] = ch
    return ["".join(row) for row in g]

tests = [
    case("s1", False, ["S.>.a", "###v#", "X.A.."], "4 steps to the keycard, 1 back, 2 down through the second turnstile, 3 left through the door.", want=10),
    case("s2", False, ["S.<.X", ".###.", "....."], "The turnstile only turns to the left, so the guard has to go round: 2 down, 4 right, 2 up.", want=8),
    case("s3", False, ["S.v.X", "..#.."], "The turnstile turns down, where there is a wall. It cannot be entered from the side either.", want=-1),
    case("h-next-door", True, ["XS"], want=1),
    case("h-no-card", True, ["SAX", "b.."], want=4),
    case("h-locked-in", True, ["SA.X", "B#.a"], want=-1),
    case("h-enter-from-side", True, ["S.^.X", "#...#"], want=6),
    case("h-stile-side-entry-only", True, ["#X#", "S^.", "###"], want=-1),
    case("h-leave-straight", True, ["S>..", "#X.#"], want=4),
    case("h-stiles-in-a-row", True, ["S>>>X", ".>>v.", "....."], want=4),
    case("h-stiles-disagree", True, ["S><X", "...."], want=5),
    case("h-card-away-from-exit", True, ["a...S.AX"], want=11),
    case("h-card-not-worth-it", True, ["a...S.AX", "####....", "####...."], want=5),
    case("h-two-doors-one-card", True, ["XCDS..c", "###.###", "###d###"]),
    case("h-same-letter-twice", True, ["f....S.fFFX"]),
    case("h-letters-e-and-v", True, ["XEFS", "##v#", "e..f", "####"]),
]
for i, a in enumerate([(8, 8, 3, 0.25, 0.15), (15, 12, 4, 0.25, 0.2), (30, 30, 6, 0.3, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, solvable(lambda: rand(rng, *a), a[0])))
tests += [
    case("h-floors", True, solvable(lambda: floors(rng, 0.12, 0.06), 100)),
    case("h-open-hall-no-exit", True, put(hall, (0, 0, "S"), (29, 29, "X"), (28, 29, "#"), (29, 28, "#"), (3, 25, "a"), (26, 4, "b"), (14, 15, "c"), (2, 9, "d"), (20, 22, "e"), (27, 17, "f")), want=-1),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
