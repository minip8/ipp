"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every pair of days."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(balance):
    n = len(balance)
    loss, i, j = min((balance[j] - balance[i], i, j) for i in range(n) for j in range(i, n))
    return [-loss, i, j] if loss < 0 else [0, -1, -1]


def case(id, hidden, balance, explanation=None):
    assert 1 <= len(balance) <= 10**5 and all(abs(b) <= 2 * 10**9 for b in balance), id
    got = mod.Solution().worstSlide(list(balance))
    if len(balance) <= 600: assert got == brute(balance), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "worstSlide", "args": [balance]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def walk(rng, n, step, drift=0):
    b, out = 0, []
    for _ in range(n):
        b += rng.randint(-step, step) + drift
        out.append(b)
    return out


rng = random.Random(20)
for _ in range(3000):
    case("small", True, [rng.randint(-3, 3) for _ in range(rng.randint(1, 9))])

B = 2 * 10**9
tests = [
    case("s1", False, [300, 900, 400, 1000, -200, 700, -100], "From 1000 on day 3 to -200 on day 4."),
    case("s2", False, [-500, -500, -200, 0, 350], "The balance never falls."),
    case("s3", False, [50, 80, 80, 20, 80, 20], "Five slides go from 80 down to 20 and lose 60. Day 1 is the smallest first day and day 3 the smallest last day for it."),
    case("h-one-day", True, [-7]),
    case("h-flat", True, [4, 4, 4, 4]),
    case("h-low-first", True, [-900, 100, 60, 800, 750, 790, 700]),
    case("h-later-high-smaller-loss", True, [500, 100, 600, 550, 900, 620, 1000]),
    case("h-all-negative", True, [-400, -100, -350, -90, -360, -20, -200]),
    case("h-same-loss-two-highs", True, [10, 3, 20, 13, 30, 23]),
    case("h-falling", True, list(range(50, -50, -3))),
    case("h-overflow", True, [0, B, 5, -B, B, -B]),
    case("h-rand-small", True, [rng.randint(-5, 5) for _ in range(40)]),
    case("h-rand-walk", True, walk(rng, 300, 500)),
    case("h-rand-climb", True, walk(rng, 600, 300, 60)),
    case("h-rising-then-dip", True, list(range(0, 6000, 2)) + [5990]),
    case("h-large", True, walk(rng, 20000, 900, 2)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
