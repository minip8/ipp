"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search of the whole board after every move."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(k, moves):
    for i in range(len(moves)):
        board = {}
        for j in range(i + 1):  # a piece has risen once for each later move into its column
            board[moves[j], moves[j + 1:i + 1].count(moves[j])] = 1 + j % 2
        lines = {p for (c, r), p in board.items()
                 if all(board.get((c + d, r)) == p for d in range(k)) or all(board.get((c, r + d)) == p for d in range(k))}
        if lines: return [i + 1, *sorted(lines)]
    return []


def case(id, hidden, k, moves, explanation=None, want=None):
    got = mod.Solution().firstLine(k, list(moves))
    if len(moves) <= 150: assert got == brute(k, moves), id
    if want is not None: assert got == want, (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "firstLine", "args": [k, moves]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, width, shift=0): return [rng.randrange(width) + shift for _ in range(n)]


def search(rng, k, n, width, good, shift=0):
    """A random game whose result satisfies `good`."""
    for _ in range(3000):
        moves = rand(rng, n, width, shift)
        if good(mod.Solution().firstLine(k, moves), moves): return k, moves
    raise SystemExit("no game found")


def longest(rng, k, n, width, tries=40):
    games = [rand(rng, n, width) for _ in range(tries)]
    return k, max(games, key=lambda g: (mod.Solution().firstLine(k, g) or [n + 1])[0])


rng = random.Random(53)
for _ in range(1500):
    k, moves = rng.randint(2, 4), rand(rng, rng.randint(0, 25), rng.randint(1, 6), -2)
    assert mod.Solution().firstLine(k, moves) == brute(k, moves), (k, moves)

mover = lambda g: 2 - g[0] % 2
tests = [
    case("s1", False, 3, [0, 1, 1, 2, 2, 7], "Move 5 lifts the piece of player 2 in column 2, and row 0 holds player 1 in columns 0, 1 and 2.", [5, 1]),
    case("s2", False, 3, [2, 3, 1, 3, 2, 1, 0, 0], "Player 2 makes move 8. It lifts the piece of player 1 in column 0 to row 1, next to those in columns 1 and 2.", [8, 1]),
    case("s3", False, 3, [3, 3, 1, 2, 3, 1, 1, 0, 2], "After move 9, player 1 has columns 1 to 3 of row 0 and player 2 has the same columns of row 1.", [9, 1, 2]),
    case("h-empty", True, 2, []),
    case("h-column", True, 4, [5, 0, 5, 1, 5, 2, 5, 9], None, [7, 1]),
    case("h-column-player-2", True, 3, [8, 1, 6, 1, 4, 1], None, [6, 2]),
    case("h-gap", True, 3, [0, 10, 1, 12, 3, 14, 4, 16], None, []),
    case("h-diagonal", True, 2, [1, 1, 0], None, []),
    case("h-across-zero", True, 3, [-1, 50, 1, 60, 0], None, [5, 1]),
    case("h-far-apart", True, 2, [10**9, -10**9, -10**9 + 2, 10**9 - 2, 0, -10**9 + 1], None, [6, 2]),
    case("h-both", True, *search(rng, 3, 14, 4, lambda g, m: len(g) == 3)),
    case("h-both-wide", True, *search(rng, 4, 40, 6, lambda g, m: len(g) == 3, -3)),
    case("h-only-opponent", True, *search(rng, 4, 60, 6, lambda g, m: len(g) == 2 and g[1] != mover(g) and g[0] > 20)),
    case("h-no-line", True, *search(rng, 5, 60, 8, lambda g, m: not g)),
    case("h-late", True, *longest(rng, 7, 1000, 12)),
    case("h-one-tall-column", True, 2, [3] * 1000, None, []),
    case("h-two-tall-columns", True, 10, [0] * 500 + [1] * 500, None, []),
    case("h-nine-columns", True, 10, [c for c in range(9) for _ in range(110)] + [20, 9], None, [992, 2]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
