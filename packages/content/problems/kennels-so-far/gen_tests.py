"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting the dogs on every arrival day after every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(stays):
    out = []
    for i in range(1, len(stays) + 1):
        known = stays[:i]
        out.append(max(sum(a <= day < b for a, b in known) for day, _ in known))
    return out


def case(id, hidden, stays, explanation=None):
    assert 1 <= len(stays) <= 10**4 and all(0 <= a < b <= 10**9 for a, b in stays), id
    got = mod.Solution().kennelsNeeded([list(s) for s in stays])
    if len(stays) <= 130: assert got == brute(stays), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "kennelsNeeded", "args": [stays]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, last, longest):
    stays = []
    for _ in range(n):
        a = rng.randint(0, last - 1)
        stays.append([a, min(last, a + rng.randint(1, longest))])
    return stays


rng = random.Random(33)
nested = [[i, 200 - i] for i in range(100)]
tests = [
    case("s1", False, [[10, 14], [2, 6], [5, 10], [3, 12], [5, 6]], "As in the table: from call 2 on, the fullest time is from day 5 to day 6."),
    case("s2", False, [[0, 3], [5, 8], [2, 6]], "The third stay overlaps both others, but those two are never there together, so two kennels are enough."),
    case("s3", False, [[4, 7], [7, 9], [1, 4], [4, 7]], "The first three stays only touch: each dog leaves before the next one comes. The last stay is at the same time as the first."),
    case("h-single", True, [[0, 10**9]]),
    case("h-shortest", True, [[10**9 - 1, 10**9], [0, 1], [10**9 - 1, 10**9], [0, 1], [0, 1]]),
    case("h-same", True, [[3, 8]] * 40),
    case("h-chain", True, [[i, i + 1] for i in range(60, 0, -1)] + [[1, 61], [0, 1], [30, 31]]),
    case("h-nested-inward", True, nested),
    case("h-nested-outward", True, nested[::-1]),
    case("h-star", True, [[10 * i, 10 * i + 4] for i in range(50)] + [[0, 500]]),
]
for i, a in enumerate([(12, 15, 6), (60, 40, 10), (130, 10**9, 10**8), (130, 300, 300), (120, 1000, 30)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 9500, 99999, 60000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
