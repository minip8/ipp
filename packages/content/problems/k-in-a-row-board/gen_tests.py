"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan of the whole board after every move."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(rows, cols, k, moves):
    board, turn, over, out = [["."] * cols for _ in range(rows)], 0, False, []
    for player, r, c in moves:
        if over or player != turn % 2 + 1 or r not in range(rows) or c not in range(cols) or board[r][c] != ".":
            out.append("illegal"); continue
        board[r][c] = str(player); turn += 1
        lines = ["".join(row) for row in board] + ["".join(col) for col in zip(*board)]
        for d in range(-rows, rows + cols):
            lines.append("".join(board[i][i + d] for i in range(rows) if 0 <= i + d < cols))
            lines.append("".join(board[i][d - i] for i in range(rows) if 0 <= d - i < cols))
        won = any(str(player) * k in line for line in lines)
        over = won or not any("." in row for row in board)
        out.append("win" if won else "draw" if over else "ok")
    return out


def case(id, hidden, conf, moves, explanation=None):
    g = mod.LineGame(*conf)
    got = [g.play(*m) for m in moves]
    if conf[0] * conf[1] * len(moves) <= 300000: assert got == brute(*conf, moves), id
    t = {"id": id, "hidden": hidden, "ctorArgs": list(conf), "calls": [{"method": "play", "args": list(m)} for m in moves], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def turns(cells):
    return [(i % 2 + 1, r, c) for i, (r, c) in enumerate(cells)]


def rand(rng, conf, n, noise):
    """Random legal moves, with some of any kind between them, and a few more after the end."""
    g, moves, player = mod.LineGame(*conf), [], 1
    free = [(r, c) for r in range(conf[0]) for c in range(conf[1])]
    rng.shuffle(free)
    for _ in range(n):
        if rng.random() < noise or not free:
            moves.append((rng.randint(1, 2), rng.randint(-1, conf[0]), rng.randint(-1, conf[1])))
        else:
            moves.append((player, *free.pop()))
        if g.play(*moves[-1]) == "ok": player = 3 - player
    return conf, moves


def full(rng, rows, cols):
    """Fills a board on which nobody gets three in a row; cols is a multiple of four."""
    cells = [[(r, c) for r in range(rows) for c in range(cols) if (c + 2 * r) % 4 // 2 == p] for p in range(2)]
    for own in cells: rng.shuffle(own)
    return turns([cell for pair in zip(*cells) for cell in pair])


def rows_of_runs(length, count):
    """Both players build runs of `length` on rows far apart, with one free cell between the runs."""
    cols = [c for c in range((length + 1) * count) if c % (length + 1) != length]
    return turns([cell for c in cols for cell in ((0, c), (99999, c))])


rng = random.Random(58)
tests = [
    case("s1", False, (3, 4, 3), [(1, 1, 1), (1, 0, 0), (2, 1, 1), (2, 0, 0), (1, 0, 2), (2, 3, 0), (2, 0, 3), (1, 2, 0), (2, 2, 2)],
         "Illegal moves leave the turn as it is. Player 1 wins with (2, 0), (1, 1) and (0, 2); after that every move is illegal."),
    case("s2", False, (2, 2, 3), [(2, 0, 0), (1, 0, 0), (2, 0, 1), (1, 1, 1), (2, 1, 0), (1, 1, 0)],
         "Player 1 has to begin. Three in a row do not fit on this board, but the draw is called only with the last free cell."),
    case("s3", False, (1, 7, 4), turns([(0, 0), (0, 6), (0, 1), (0, 5), (0, 3), (0, 4), (0, 2)]),
         "The last free cell joins columns 0 and 1 with column 3, so the move is a win and not a draw."),
    case("h-one-cell", True, (1, 1, 1), [(1, 0, 1), (1, 1, 0), (1, 0, 0), (2, 0, 0)]),
    case("h-one-cell-draw", True, (1, 1, 2), [(2, 0, 0), (1, 0, 0), (2, 0, 0)]),
    case("h-more-than-k", True, (3, 9, 4), turns([(1, 0), (0, 0), (1, 1), (0, 2), (1, 2), (0, 4), (1, 4), (0, 6), (1, 5), (0, 8), (1, 6), (2, 0), (1, 3), (2, 1)])),
    case("h-marks-apart", True, (5, 5, 3), turns([(0, 0), (4, 4), (0, 2), (4, 2), (0, 3), (4, 1), (1, 4), (3, 0), (2, 4), (1, 1), (0, 4)])),
    case("h-falling-diagonal", True, (6, 5, 4), turns([(2, 0), (0, 0), (5, 3), (0, 1), (3, 1), (0, 2), (4, 2)])),
    case("h-no-wrap", True, (4, 4, 3), turns([(0, 2), (3, 0), (0, 3), (3, 1), (1, 0), (2, 3), (1, 1), (2, 2)])),
    case("h-far-outside", True, (100000, 100000, 2), [(1, -1, -1), (1, 10**9, 0), (1, 0, -10**9), (1, 0, 100000), (1, 99999, 99999), (2, 1, 0), (1, 99998, 99998)]),
    # rows * cols is 2^32 + 32, and the 32nd move must not end the game.
    case("h-huge-board", True, (49248, 87211, 100), turns([(i * 1500, i * 2700) for i in range(32)] + [(1, 0), (0, 1)])),
]
for i, a in enumerate([((3, 3, 3), 14, 0.3), ((6, 7, 4), 60, 0.3), ((12, 9, 5), 150, 0.3), ((9, 20, 7), 220, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-full-board", True, (20, 24, 3), full(rng, 20, 24)))
tests.append(case("h-long-runs", True, (100000, 100000, 100), rows_of_runs(99, 11) + [(1, 0, 99), (2, 99999, 99)]))
for _ in range(1500):  # small random games, only checked
    conf = (rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 5))
    case("check", True, *rand(rng, conf, conf[0] * conf[1] + 4, 0.15))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
