"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a count number by number, and for large n against a digit-by-digit count."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def plain(x):
    while x:
        if x % 4 > 1: return False
        x //= 4
    return True


def by_digits(n):
    """Numbers from 0 to n - 1, by the first digit in which they are smaller than n; then without zero."""
    digits = []
    while n: digits.append(n % 4); n //= 4
    total = 0
    for i in range(len(digits) - 1, -1, -1):
        total += min(digits[i], 2) * 2**i
        if digits[i] > 1: break
    return total - 1


counts, count = [], 0
for n in range(1, 70000):
    counts.append(count); count += plain(n)
assert mod.Solution().countBelow(list(range(1, 70000))) == counts == [by_digits(n) for n in range(1, 70000)]


def case(id, hidden, limits, explanation=None):
    got = mod.Solution().countBelow(list(limits))
    assert got == [by_digits(n) for n in limits] and all(1 <= n <= MOST for n in limits), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countBelow", "args": [limits]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def digits(rng, length, tail=""):
    return int("1" + "".join(rng.choice("01") for _ in range(length)) + tail, 4)


MOST = 9 * 10**15  # above 2^53 a number does not survive JSON
rng = random.Random(4)
tests = [
    case("s1", False, [66, 5], "1, 4, 5, 16, 17, 20, 21, 64 and 65 are below 66; 1 and 4 are below 5."),
    case("s2", False, [60, 64, 65], "60 is 330 in base 4. The plain numbers below it are 1, 4, 5, 16, 17, 20 and 21, and there are no more until 64 itself, which counts only for 65."),
    case("s3", False, [1, 2, 2], "1 is the smallest plain number, and it is not less than itself."),
    case("h-first-hundred", True, list(range(1, 101))),
    case("h-late-two", True, [int("1101002", 4)]),
    case("h-late-three-then-ones", True, [int("1013111", 4)]),
    case("h-32-bit", True, [2**31 - 1, 2**31, 2**32, 2**32 + 1]),
    case("h-around-powers", True, [4**e + d for e in range(1, 27) for d in (-1, 0, 1)]),
    case("h-around-twice-powers", True, [2 * 4**e + d for e in range(1, 27) for d in (-1, 0, 1) if 2 * 4**e < MOST]),
    case("h-all-ones", True, [int("1" * e, 4) for e in range(1, 27)]),
    case("h-max", True, [MOST]),
    case("h-rand-zeros-ones", True, [digits(rng, rng.randint(5, 25)) for _ in range(200)]),
    case("h-rand-two-near-end", True, [digits(rng, 20, "2010"), digits(rng, 22, "301"), digits(rng, 24, "2")] * 2),
    case("h-rand-mid", True, [rng.randint(1, 10**9) for _ in range(500)]),
    case("h-large", True, [rng.randint(1, MOST) if i % 2 else digits(rng, 25) for i in range(8000)]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
