"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against listing every message (short strings) and an exact count from the back (longer ones)."""
import json, random, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


@lru_cache(None)
def is_prime(x):
    if x < 2: return False
    d = 2
    while d * d <= x:
        if x % d == 0: return False
        d += 1
    return True


def fits(piece):
    return str(int(piece)) == piece and int(piece) < 10**6 and is_prime(int(piece))


def messages(s):
    """Every way to put a cut or no cut between neighbouring digits."""
    found = 0
    for mask in range(1 << (len(s) - 1)):
        pieces, start = [], 0
        for i in range(len(s)):
            if i == len(s) - 1 or mask >> i & 1:
                pieces.append(s[start:i + 1]); start = i + 1
        found += all(fits(p) for p in pieces)
    return found


def from_the_back(s):
    after = [1]  # after[k]: messages for the last k digits
    for i in range(len(s) - 1, -1, -1):
        after.append(sum(after[len(s) - e] for e in range(i + 1, min(i + 6, len(s)) + 1) if fits(s[i:e])))
    return after[-1]


def case(id, hidden, digits, explanation=None):
    assert 1 <= len(digits) <= 5 * 10**4 and set(digits) <= set("0123456789"), id
    got = mod.Solution().countMessages(digits)
    if len(digits) <= 10: assert got == messages(digits), id
    if len(digits) <= 2000: assert got == from_the_back(digits) % (10**9 + 7), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countMessages", "args": [digits]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def spoken(rng, n, most):
    """At least n digits that hold a message of primes below `most`."""
    s = ""
    for _ in range(4 * n):
        x = rng.randrange(most)
        if is_prime(x): s += str(x)
        if len(s) >= n: break
    return s + "7"


rng = random.Random(88)
for _ in range(250):
    case("small", True, "".join(rng.choice("0123456789" if rng.random() < 0.4 else "12337") for _ in range(rng.randint(1, 9))))

tests = [
    case("s1", False, "1373", "The messages are 13 7 3, 13 73, 137 3 and 1373."),
    case("s2", False, "207", "After 2, the next number would have to start with the 0. And 20 and 207 are not prime (207 = 9 * 23)."),
    case("s3", False, "1123", "The messages are 11 2 3, 11 23 and 1123."),
    case("h-one", True, "1"),
    case("h-two", True, "2"),
    case("h-zero", True, "0"),
    case("h-leading-zero", True, "0023"),
    case("h-zero-inside-prime", True, "1012003"),
    case("h-largest-prime", True, "999983"),
    case("h-seven-digits", True, "1000003"),
    case("h-dead-end", True, "2357235723572357235723572357235723572357235723578"),
    case("h-all-nines", True, "9" * 60),
    case("h-rand-short", True, spoken(rng, 30, 1000)),
    case("h-rand-zeros", True, "".join(rng.choice(["101", "307", "5003", "70001", "2", "3"]) for _ in range(60))),
    case("h-rand-medium", True, spoken(rng, 1500, 10**6)),
    case("h-large-threes", True, "3" * 30000),
    case("h-large-small-primes", True, spoken(rng, 40000, 100)),
    case("h-large", True, spoken(rng, 49990, 10**6)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
