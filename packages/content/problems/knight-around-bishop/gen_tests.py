"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Bellman-Ford-style relaxation over the same (square, captured) states on small boards."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MOVES = ((1, 2), (2, 1), (2, -1), (1, -2), (-1, -2), (-2, -1), (-2, 1), (-1, 2))


def relax(n, k, t, b):
    INF = float("inf")
    d = {(r, c, x): INF for r in range(n) for c in range(n) for x in (0, 1)}
    d[(k[0], k[1], 0)] = 0
    ok = lambda r, c, x: x or (r, c) == tuple(b) or abs(r - b[0]) != abs(c - b[1])
    changed = True
    while changed:
        changed = False
        for (r, c, x), v in list(d.items()):
            if v == INF: continue
            for dr, dc in MOVES:
                nr, nc = r + dr, c + dc
                if 0 <= nr < n and 0 <= nc < n and ok(nr, nc, x):
                    s = (nr, nc, x or (nr, nc) == tuple(b))
                    if d[s] > v + 1: d[s] = v + 1; changed = True
    best = min(d[(t[0], t[1], 0)], d[(t[0], t[1], 1)])
    return -1 if best == INF else best


def case(id, hidden, n, k, t, b, explanation=None):
    assert k != b and (abs(k[0] - b[0]) != abs(k[1] - b[1]))
    got = mod.Solution().minKnightMoves(n, list(k), list(t), list(b))
    if n <= 12:
        assert got == relax(n, k, t, b), id
    t_ = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "minKnightMoves", "args": [n, k, t, b]}],
          "expected": [got]}
    if explanation: t_["explanation"] = explanation
    return t_


def rand(rng, n):
    while True:
        b = [rng.randrange(n), rng.randrange(n)]
        k = [rng.randrange(n), rng.randrange(n)]
        if k != b and abs(k[0] - b[0]) != abs(k[1] - b[1]):
            return n, k, [rng.randrange(n), rng.randrange(n)], b


rng = random.Random(67)
tests = [
    case("s1", False, 5, [0, 1], [4, 4], [2, 2], "The target is attacked, so the knight captures the bishop first and then needs four more moves."),
    case("s2", False, 5, [0, 1], [4, 3], [2, 2], "Capturing on the way is a shortcut: [0, 1] -> [2, 2] -> [4, 3]."),
    case("s3", False, 3, [0, 1], [2, 2], [1, 1], "Both of the knight's moves land on the bishop's diagonals."),
    case("h-already-there", True, 8, [3, 0], [3, 0], [0, 0]),
    case("h-tiny-board", True, 2, [0, 0], [1, 1], [0, 1]),
    case("h-target-is-bishop", True, 8, [0, 0], [4, 3], [4, 3]),
    case("h-no-bishop-effect", True, 8, [0, 0], [7, 7], [7, 0]),
    case("h-corner-detour", True, 4, [0, 1], [0, 0], [1, 1]),
    case("h-revisit-after-capture", True, 6, [0, 1], [4, 4], [2, 2]),
]
for i, n in enumerate([4, 5, 6, 8, 8, 10, 12, 12]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n)))
tests.append(case("h-large", True, 300, [0, 1], [299, 299], [150, 150]))
tests.append(case("h-large-far", True, 300, [0, 0], [299, 298], [1, 5]))
tests.append(case("h-large-random", True, *rand(rng, 250)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
