"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the definition of the quotient and the remainder."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

LOW, HIGH = -2**31, 2**31 - 1


def solve(a, b):
    q, r = mod.Solution().divide(a, b)
    if b == 0: assert (q, r) == (-1, a)
    elif (a, b) == (LOW, -1): assert (q, r) == (LOW, 0)
    else:
        assert a == q * b + r and abs(r) < abs(b) and (r == 0 or (r < 0) == (a < 0)), (a, b)
        assert LOW <= q <= HIGH
    return [q, r]


def case(id, hidden, a, b, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "divide", "args": [a, b]}], "expected": [solve(a, b)]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(29)
for a in range(-40, 41):
    for b in range(-40, 41): solve(a, b)
for _ in range(5000): solve(rng.randint(LOW, HIGH), rng.randint(LOW, HIGH) >> rng.randint(0, 31))

tests = [
    case("s1", False, 47, 6, "7 * 6 is 42, and 5 is left."),
    case("s2", False, -47, 6, "-47 / 6 is -7.83..., which rounded towards zero is -7. -7 * 6 is -42, so -5 is left."),
    case("s3", False, 12, 0, "Dividing by zero gives -1 and leaves a as the remainder."),
    case("h-negative-divisor", True, 47, -6),
    case("h-both-negative", True, -47, -6),
    case("h-zero", True, 0, -9),
    case("h-zero-by-zero", True, 0, 0),
    case("h-negative-by-zero", True, -12, 0),
    case("h-lowest-by-zero", True, LOW, 0),
    case("h-overflow", True, LOW, -1),
    case("h-lowest-by-one", True, LOW, 1),
    case("h-highest-by-minus-one", True, HIGH, -1),
    case("h-lowest-by-two", True, LOW, 2),
    case("h-lowest-by-lowest", True, LOW, LOW),
    case("h-highest-by-lowest", True, HIGH, LOW),
    case("h-lowest-by-highest", True, LOW, HIGH),
    case("h-smaller", True, -5, 1000),
    case("h-exact", True, -1000000000, 1000),
]
for i, shift in enumerate([0, 9, 17, 27]):
    tests.append(case(f"h-rand-{i}", True, rng.randint(LOW, HIGH), (rng.randint(LOW, HIGH) >> shift) or 3))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
