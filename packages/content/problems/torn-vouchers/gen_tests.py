"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against joining every pair of pieces."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(pieces, code):
    return sum(i != j and a + b == code for i, a in enumerate(pieces) for j, b in enumerate(pieces))


def case(id, hidden, pieces, code, explanation=None):
    got = mod.Solution().countPairs(list(pieces), code)
    if len(pieces) <= 400: assert got == brute(pieces, code), (id, pieces, code)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countPairs", "args": [pieces, code]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, size, period, letters):
    """Mostly beginnings and endings of a code that repeats after `period` characters."""
    base = "".join(rng.choice(letters) for _ in range(period))
    code = (base * size)[:size]
    pieces = []
    for _ in range(n):
        k = rng.randint(1, size)
        pieces.append(rng.choice([code[:k], code[-k:], code[:k], code[-k:], "".join(rng.choice(letters) for _ in range(rng.randint(1, size + 1)))]))
    return pieces, code


rng = random.Random(378)
for _ in range(4000):
    size = rng.randint(1, 8)
    case("check", True, *rand(rng, rng.randint(1, 8), size, rng.randint(1, size), rng.choice(["A", "A7", "ABC"])))

long_code = "".join(rng.choice("AB7") for _ in range(1800))
n = 46400
tests = [
    case("s1", False, ["7A", "7A7A", "7A", "7A7", "A"], "7A7A", "The pairs are (0, 2), (2, 0) and (3, 4)."),
    case("s2", False, ["Q", "QQ", "Q"], "QQQ", "Piece 1 fits before and after each of the other two: (0, 1), (1, 0), (1, 2) and (2, 1)."),
    case("s3", False, ["X9", "9X", "X9X"], "X9X9", "Joining piece 0 to itself is not allowed. Piece 2 would need the piece 9 after it, and piece 1 cannot be the left piece."),
    case("h-one-piece", True, ["A"], "AA"),
    case("h-one-letter-code", True, ["A", "A"], "A"),
    case("h-whole-code", True, ["AB", "AB", "ABAB"], "AB"),
    case("h-wrong-order-only", True, ["CD", "AB"], "CDCDAB"),
    case("h-one-order", True, ["34", "12"], "1234"),
    case("h-too-long", True, ["ABCD", "ABC", "D", "ABCDE", "DABC"], "ABCD"),
    case("h-equal-halves", True, ["AB"] * 5 + ["A", "BAB", "ABA", "B"], "ABAB"),
    case("h-equal-text-each-counts", True, ["A"] * 3 + ["B"] * 4, "AB"),
    case("h-all-lengths", True, ["A" * k for k in range(1, 13)], "A" * 12),
]
for i, (m, size, period, letters) in enumerate([(12, 4, 2, "A7"), (60, 9, 3, "ABC"), (150, 12, 12, "XY"), (150, 20, 1, "Z"), (80, 30, 5, "0123456789")]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, m, size, period, letters)))
tests.append(case("h-long-code", True, [long_code[:600], long_code[600:], long_code[:1799], long_code[-1]], long_code))
tests.append(case("h-large", True, ["A"] * n, "AA"))
assert tests[-1]["expected"] == [n * (n - 1)] and n * (n - 1) > 2**31
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
