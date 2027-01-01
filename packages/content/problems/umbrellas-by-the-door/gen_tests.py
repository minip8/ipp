"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against writing out every short sequence and against the reflection formula."""
import json, importlib.util, pathlib
from itertools import accumulate, product
from math import comb

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(start, end, most):
    found = 0
    for n in range(most + 1):
        for seq in product((1, -1), repeat=n):
            counts = list(accumulate(seq, initial=start))
            found += min(counts) >= 0 and counts[-1] == end
    return found


def formula(start, end, most):
    found = 0
    for n in range(most + 1):
        brings, odd = divmod(n + end - start, 2)
        if not odd and 0 <= brings <= n: found += comb(n, brings) - comb(n, brings + start + 1)
    return found


def case(id, hidden, start, end, most, explanation=None):
    got = mod.Solution().countDays(start, end, most)
    assert got == formula(start, end, most) < 2**53, id
    if most <= 9: assert got == brute(start, end, most), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countDays", "args": [start, end, most]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for s, e, m in product(range(5), range(5), range(9)): case("check", True, s, e, m)

tests = [
    case("s1", False, 1, 2, 3, "One sequence of one event and three sequences of three events."),
    case("s2", False, 0, 0, 4, "The empty sequence, bring-take, bring-take-bring-take and bring-bring-take-take."),
    case("s3", False, 5, 2, 2, "Three umbrellas are gone, which needs at least three takes."),
    case("h-nothing-happened", True, 7, 7, 0),
    case("h-nothing-fits", True, 7, 8, 0),
    case("h-just-enough", True, 9, 2, 7),
    case("h-from-empty", True, 0, 3, 9),
    case("h-to-empty", True, 3, 0, 9),
    case("h-wrong-parity", True, 2, 3, 2),
    case("h-high-end", True, 0, 100, 50),
    case("h-high-start", True, 100, 51, 50),
    case("h-never-empty", True, 100, 100, 50),
    case("h-most-from-empty", True, 0, 0, 50),
    case("h-past-32-bits", True, 1, 0, 37),
    case("h-middle", True, 6, 11, 29),
    case("h-big-count", True, 50, 50, 50),
    case("h-climb-to-top", True, 50, 100, 50),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
