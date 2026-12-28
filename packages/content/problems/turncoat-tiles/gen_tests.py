"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that tests every pair of same-coloured tiles on a common line."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, moves):
    wall = {}
    for colour, x, y in moves:
        turned = set()
        for (a, b), c in wall.items():
            dx, dy = a - x, b - y
            far = max(abs(dx), abs(dy))
            if c != colour or not (dx == 0 or dy == 0 or abs(dx) == abs(dy)): continue
            between = [(x + dx // far * i, y + dy // far * i) for i in range(1, far)]
            if all(wall.get(p) == 3 - colour for p in between): turned |= set(between)
        for p in turned: wall[p] = colour
        wall[x, y] = colour
    shown = list(wall.values())
    return [shown.count(1), shown.count(2)]


def case(id, hidden, n, moves, explanation=None):
    got = mod.Solution().countTiles(n, [list(m) for m in moves])
    assert len({(c, r) for _, c, r in moves}) == len(moves), id
    if len(moves) <= 2500: assert got == brute(n, moves), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countTiles", "args": [n, moves]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, colour):
    cells = rng.sample([(c, r) for c in range(n) for r in range(n)], m)
    return n, [[colour(i), c, r] for i, (c, r) in enumerate(cells)]


def grown(rng, n, m):
    """Moves next to tiles already hung, so that many runs get closed."""
    seen, edge, moves = set(), [(n // 2, n // 2)], []
    while edge and len(moves) < m:
        c, r = edge.pop(rng.randrange(len(edge)))
        if (c, r) in seen: continue
        seen.add((c, r)); moves.append([1 + len(moves) % 2, c, r])
        edge += [(c + a, r + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if 0 <= c + a < n and 0 <= r + b < n and (c + a, r + b) not in seen]
    return n, moves


rng = random.Random(23)
star = [[2, 3 + a * i, 3 + b * i] for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b for i in (1, 2)]
ends = [[1, 3 + a * 3, 3 + b * 3] for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]
long_runs = [[2, c, r] for r in range(1, 99) for c in range(1, 99) if (c + r) % 7] + [[1, c, r] for r in range(100) for c in (0, 99)] + [[1, c, r] for r in range(1, 99) for c in range(1, 99) if (c + r) % 7 == 0]
tests = [
    case("s1", False, 4, [[1, 0, 0], [2, 1, 0], [2, 2, 0], [1, 3, 0], [2, 3, 1]],
         "The tile at column 3 of row 0 turns the two blue tiles beside it. The last tile finds red tiles next to it, but no blue one behind them."),
    case("s2", False, 3, [[1, 0, 0], [2, 1, 1], [1, 2, 2], [2, 1, 0], [1, 2, 0], [2, 0, 2]],
         "The third move turns the centre red along a diagonal, and the fifth turns the tile at column 1 of row 0. The last blue tile looks at the red centre, with a red tile behind it, so nothing turns: five red and one blue."),
    case("s3", False, 5, [[2, 0, 2], [1, 1, 2], [1, 3, 2], [2, 4, 2]],
         "The hook at column 2 is empty, so neither red tile is part of an unbroken run between the two blue ones."),
    case("h-empty", True, 1, []),
    case("h-one", True, 1, [[2, 0, 0]]),
    case("h-all-directions", True, 7, star + ends + [[1, 3, 3]]),
    case("h-edge-not-closed", True, 7, star + [[1, 3, 3]]),
    case("h-no-chain", True, 5, [[1, 2, 0], [2, 2, 1], [1, 0, 2], [2, 1, 2], [2, 2, 2], [1, 3, 2]]),
    case("h-wraps", True, 3, [[1, 2, 1], [2, 0, 1], [1, 1, 1], [2, 1, 0], [1, 1, 2], [2, 0, 0], [1, 2, 0]]),
]
for i, (n, m) in enumerate([(4, 16), (6, 30), (9, 81), (20, 300)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, m, lambda _: rng.randint(1, 2))))
tests.append(case("h-alternating", True, *rand(rng, 30, 900, lambda i: 1 + i % 2)))
tests.append(case("h-grown", True, *grown(rng, 40, 1600)))
tests.append(case("h-grown-large", True, *grown(rng, 100, 6000)))
tests.append(case("h-long-runs", True, 100, long_runs))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
