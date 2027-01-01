"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against exact fractions computed from each skipper's own list of trips."""
import json, random, re, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(log, min_trips, min_average, min_percent):
    out = []
    for name in sorted({t[0] for t in log}):
        mine = [t for t in log if t[0] == name]
        average = Fraction(sum(t[1] for t in mine), len(mine))
        share = Fraction(len([t for t in mine if t[2]]), len(mine))
        if len(mine) >= min_trips and average >= min_average and share >= Fraction(min_percent, 100): out.append(name)
    return out


def case(id, hidden, log, min_trips, min_average, min_percent, explanation=None):
    assert 1 <= len(log) <= 2 * 10**5 and 1 <= min_trips <= 2 * 10**5
    assert 0 <= min_average <= 500 and 0 <= min_percent <= 100
    for name, score, fresh in log:
        assert re.fullmatch("[a-z]{1,10}", name) and 0 <= score <= 500 and isinstance(fresh, bool)
    args = [[t[0] for t in log], [t[1] for t in log], [t[2] for t in log], min_trips, min_average, min_percent]
    got = mod.Solution().invited(*args)
    if len(log) <= 1500: assert got == brute(log, min_trips, min_average, min_percent), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "invited", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def words(rng, n, length):
    seen = {}
    for _ in range(20 * n):
        if len(seen) == n: break
        seen["".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(1, length)))] = True
    assert len(seen) == n
    return list(seen)


def rand(rng, n, names, low, high, share):
    return [(rng.choice(names), rng.randint(low, high), rng.random() < share) for _ in range(n)]


def mixed(rng, rows):
    """rows of (name, scores, number of recent trips), shuffled into one log"""
    log = [(name, s, k < fresh) for name, scores, fresh in rows for k, s in enumerate(scores)]
    rng.shuffle(log)
    return log


rng = random.Random(149)
for _ in range(1500):
    low = rng.randint(0, 490)
    case("check", True, rand(rng, rng.randint(1, 15), ["a", "b", "ab", "c"], low, low + 10, rng.random()),
         rng.randint(1, 4), rng.randint(low, low + 10), rng.choice([0, 20, 25, 33, 34, 50, 60, 66, 67, 75, 100]))

T, F = True, False
tests = [
    case("s1", False, [("runa", 470, T), ("odd", 500, T), ("runa", 430, F), ("liv", 500, F), ("odd", 399, T), ("liv", 480, F)], 2, 450, 50,
         "Runa meets every minimum exactly. Odd's average of 449.5 is too low, and Liv has no recent trips."),
    case("s2", False, [("tor", 500, T), ("siv", 300, T), ("siv", 420, F), ("siv", 300, F), ("ask", 340, T), ("ask", 340, T), ("ask", 340, F)], 3, 340, 34,
         "Tor has only one trip. Siv's average is 340, but one recent trip out of three is less than 34%. Two out of three is enough for Ask."),
    case("s3", False, [("ida", 410, F), ("bo", 409, T), ("ida", 410, F), ("bo", 410, T)], 1, 410, 0,
         "Recent trips do not matter here. Bo's average is 409.5, which is less than 410."),
    case("h-one-trip", True, [("a", 0, F)], 1, 0, 0),
    case("h-nobody", True, [("a", 500, T), ("b", 500, T)], 2, 0, 0),
    case("h-all-recent", True, mixed(rng, [("ann", [400] * 5, 5), ("anna", [400] * 5, 4), ("an", [500] * 7, 7)]), 5, 400, 100),
    case("h-percent-29", True, mixed(rng, [("x", [450] * 100, 29), ("y", [450] * 100, 28), ("z", [450] * 100, 57)]), 100, 450, 29),
    case("h-percent-57", True, mixed(rng, [("x", [450] * 100, 57), ("y", [450] * 100, 58), ("z", [450] * 100, 56)]), 100, 450, 57),
    case("h-third-below", True, mixed(rng, [("eli", [450, 450, 449], 3), ("ola", [450, 451, 449], 3), ("per", [500, 500, 349], 3)]), 3, 450, 50),
    case("h-old-trips-count", True, mixed(rng, [("gro", [500, 500, 100, 100], 2), ("leif", [100, 100, 500, 500], 2)]), 4, 300, 50),
    case("h-perfect", True, mixed(rng, [("kai", [500] * 30, 30), ("moa", [500] * 29 + [499], 30), ("una", [500] * 30, 29)]), 30, 500, 100),
]
for i, (n, k, low, high, share, limits) in enumerate([(30, 6, 440, 460, 0.5, (4, 450, 50)), (300, 40, 300, 500, 0.6, (6, 400, 60)), (1500, 12, 0, 500, 0.3, (110, 245, 30))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, words(rng, k, 4), low, high, share), *limits))
names = words(rng, 4500, 5)
log = [(name, rng.randint(350, 500), rng.random() < 0.7) for name in names] + rand(rng, 4000, names, 350, 500, 0.7)
rng.shuffle(log)
tests.append(case("h-large", True, log, 2, 420, 60))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
print([(t["id"], t["expected"][0][:8], len(t["expected"][0])) for t in tests])
