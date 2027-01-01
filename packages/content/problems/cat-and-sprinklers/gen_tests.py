"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against painting the whole lawn and walking over it."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(rows, cols, cat, sprinklers):
    wet = [[False] * cols for _ in range(rows)]
    for r, c in sprinklers:
        for i in range(cols): wet[r][i] = True
        for i in range(rows): wet[i][c] = True
    assert not wet[cat[0]][cat[1]]
    best = 0
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        for k in range(1, rows + cols):
            r, c = cat[0] + k * dr, cat[1] + k * dc
            if not (0 <= r < rows and 0 <= c < cols) or wet[r][c]: break
            best = max(best, k)
    return best


def case(id, hidden, rows, cols, cat, sprinklers, explanation=None):
    got = mod.Solution().longestDash(rows, cols, list(cat), [list(s) for s in sprinklers])
    assert all(r != cat[0] and c != cat[1] and 0 <= r < rows and 0 <= c < cols for r, c in sprinklers), id
    if rows * cols <= 10000: assert got == brute(rows, cols, cat, sprinklers), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestDash", "args": [rows, cols, cat, sprinklers]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, n, gap=0):
    cat = [rng.randrange(rows), rng.randrange(cols)]
    far = lambda v, at: abs(v - at) > gap
    out = []
    for _ in range(n * 4):
        r, c = rng.randrange(rows), rng.randrange(cols)
        if len(out) < n and far(r, cat[0]) and far(c, cat[1]): out.append([r, c])
    return rows, cols, cat, out


rng = random.Random(206)
B = 10**9
tests = [
    case("s1", False, 7, 8, [3, 4], [[1, 7], [6, 0]],
         "Rows 1 and 6 and columns 0 and 7 are wet. To the left the cat can cross columns 3, 2 and 1, which is more than in any other direction."),
    case("s2", False, 5, 6, [1, 2], [],
         "Nothing is wet. The cat can run 3 steps down to row 4 or 3 steps right to column 5."),
    case("s3", False, 6, 9, [2, 2], [[1, 1], [3, 3], [5, 8]],
         "Rows 1 and 3 and columns 1 and 3 are wet, so all four squares next to the cat are wet."),
    case("h-one-square", True, 1, 1, [0, 0], []),
    case("h-one-row", True, 1, 12, [0, 3], []),
    case("h-one-column", True, 12, 1, [9, 0], []),
    case("h-corner", True, 9, 9, [0, 0], [[8, 8]]),
    case("h-up", True, 10, 6, [8, 3], [[9, 2], [1, 4], [1, 5]]),
    case("h-right", True, 6, 20, [3, 4], [[2, 1], [4, 17], [5, 18], [2, 17]]),
    case("h-same-square", True, 8, 8, [5, 5], [[2, 2]] * 5),
    case("h-huge-empty", True, B, B, [0, B - 1], []),
    case("h-huge-middle", True, B, B, [B // 2, B // 2], [[3, 5], [B - 2, B - 9]]),
]
for i, (r, c, n) in enumerate([(12, 15, 3), (40, 30, 6), (100, 100, 12)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, r, c, n)))
for i in range(3000):  # checked against the brute force only
    case(f"check-{i}", True, *rand(rng, rng.randint(1, 12), rng.randint(1, 12), rng.randint(0, 5)))
tests.append(case("h-large-near", True, *rand(rng, 200000, 200000, 3000)))
tests.append(case("h-large-far", True, *rand(rng, B, B, 6000, 2 * 10**8)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
