"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a check of every substring and, for long strings, the sum over runs."""
import json, random, itertools, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(s):
    return sum(len(set(s[i:j])) == 1 for i in range(len(s)) for j in range(i + 1, len(s) + 1))


def by_runs(s):
    lengths = [len(list(g)) for _, g in itertools.groupby(s)]
    return sum(n * (n + 1) // 2 for n in lengths) % (10**9 + 7)


def case(id, hidden, s, explanation=None):
    got = mod.Solution().countPieces(s)
    assert got == by_runs(s), id
    if len(s) <= 200: assert got == brute(s), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countPieces", "args": [s]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def runs(rng, n, letters, longest):
    s = ""
    while len(s) < n:
        s += rng.choice(letters) * rng.randint(1, longest)
    return s[:n]


rng = random.Random(297)
tests = [
    case("s1", False, "rrggg", "Five single lamps, one \"rr\", two \"gg\" and one \"ggg\"."),
    case("s2", False, "abab", "No two neighbours match, so only the four single lamps count."),
    case("s3", False, "bbabb", "Five single lamps and two \"bb\" at different places. \"bbabb\" itself mixes two colours."),
    case("h-one", True, "z"),
    case("h-two-same", True, "qq"),
    case("h-last-run", True, "abcdddd"),
    case("h-first-run", True, "ddddcba"),
    case("h-all-same", True, "k" * 150),
    case("h-alphabet", True, "abcdefghijklmnopqrstuvwxyz" * 3),
    case("h-rand-two", True, runs(rng, 60, "ab", 1)),
    case("h-rand-short", True, runs(rng, 200, "abc", 4)),
    case("h-rand-long", True, runs(rng, 200, "xyz", 40)),
    case("h-rand-wide", True, runs(rng, 3000, "abcdefghijklmnopqrstuvwxyz", 9)),
    case("h-just-over", True, "m" * 44721),
    case("h-large", True, "w" * 10**5),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
