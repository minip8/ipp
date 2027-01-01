"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against turning every loose patch about the centre with complex numbers."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(quilt, turns):
    # Twice the offset from the centre, x to the right and y up; a clockwise quarter turn is * -i.
    n = len(quilt)
    out = [[None] * n for _ in range(n)]
    for r in range(n):
        for c in range(n):
            x, y = 2 * c - (n - 1), (n - 1) - 2 * r
            at = complex(x, y)
            if abs(x) != abs(y):
                for _ in range(turns % 4): at *= -1j
            row, col = (n - 1 - int(at.imag)) // 2, (int(at.real) + n - 1) // 2
            assert out[row][col] is None
            out[row][col] = quilt[r][c]
    return out


def case(id, hidden, quilt, turns, explanation=None):
    got = mod.Solution().turnPatches([list(r) for r in quilt], turns)
    assert got == brute(quilt, turns), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "turnPatches", "args": [quilt, turns]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top): return [[rng.randint(0, top) for _ in range(n)] for _ in range(n)]


rng = random.Random(590)
tests = [
    case("s1", False, [[1, 2, 3, 4], [5, 6, 7, 8], [9, 1, 2, 3], [4, 5, 6, 7]], 1,
         "The top pair 2, 3 moves to the right side, the right pair 8, 3 to the bottom, the bottom pair 5, 6 to the left side and the left pair 5, 9 to the top."),
    case("s2", False, [[10, 20, 30], [40, 50, 60], [70, 80, 90]], 2, "Two quarter turns swap 20 with 80 and 40 with 60. Everything else is under a ribbon."),
    case("s3", False, [[3, 8], [8, 1]], 3, "In a quilt of two by two every patch is under a ribbon."),
    case("h-one", True, [[7]], 1),
    case("h-none", True, rand(rng, 5, 9), 0),
    case("h-full-circle", True, rand(rng, 5, 99), 4),
    case("h-three", True, [[5 * r + c for c in range(5)] for r in range(5)], 3),
    case("h-odd-one", True, [[7 * r + c for c in range(7)] for r in range(7)], 1),
    case("h-even-two", True, [[6 * r + c for c in range(6)] for r in range(6)], 2),
    case("h-many-turns", True, rand(rng, 6, 10**9), 10**9 - 1),
    case("h-most-turns", True, rand(rng, 9, 10**9), 10**9),
]
for i, (n, top, turns) in enumerate([(3, 9, 1), (4, 1, 3), (8, 50, 6), (11, 1000, 5), (20, 10**9, 7), (31, 99, 2)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, top), turns))
tests.append(case("h-large", True, rand(rng, 150, 9), 999_999_999))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
print(tests[0]["expected"])
