"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look through all visits for every check."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

BIG = 10**9


def brute(boxes, visits, span, checks):
    return [boxes - len({b for b, time in visits if t - span <= time <= t}) for t in checks]


def case(id, hidden, boxes, visits, span, checks, explanation=None):
    assert 1 <= boxes <= 10**5 and len(visits) <= 10**5 and len(checks) <= 10**5, id
    assert all(1 <= b <= boxes and 0 <= t <= BIG for b, t in visits) and all(0 <= t <= BIG for t in [span, *checks]), id
    got = mod.Solution().boxesLeftAlone(boxes, [list(v) for v in visits], span, list(checks))
    if len(visits) * len(checks) <= 10**6: assert got == brute(boxes, visits, span, checks), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "boxesLeftAlone", "args": [boxes, visits, span, checks]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, boxes, n, k, last, span, busy=None):
    """Visits go to `busy` different boxes at most."""
    used = rng.sample(range(1, boxes + 1), min(busy or boxes, boxes))
    return boxes, [[rng.choice(used), rng.randint(0, last)] for _ in range(n)], span, [rng.randint(0, last) for _ in range(k)]


rng = random.Random(438)
for _ in range(2000):  # many small inputs, not stored
    case("check", True, *rand(rng, rng.randint(1, 6), rng.randint(0, 10), rng.randint(0, 6), rng.choice([4, 12, 30]), rng.randint(0, 12)))

tests = [
    case("s1", False, 4, [[2, 9], [1, 3], [2, 5], [4, 6]], 3, [9, 6, 2],
         "From 6 to 9 boxes 2 and 4 are visited, from 3 to 6 boxes 1, 2 and 4, and up to time 2 none."),
    case("s2", False, 3, [[1, 10], [1, 12], [1, 12]], 5, [17, 15, 18],
         "Only box 1 is ever visited. At 17 its visits at time 12 are exactly 5 old and still count. At 18 they no longer do."),
    case("s3", False, 2, [[2, 7], [1, 8]], 0, [7, 7, 8, 9],
         "With a span of 0 only a visit at the very time of the check counts: box 2 at time 7, box 1 at time 8, none at time 9."),
    case("h-no-visits", True, 5, [], 10, [3, 0, 10]),
    case("h-no-checks", True, 5, [[1, 1]], 10, []),
    case("h-one-box", True, 1, [[1, 5]], 2, [8, 4, 5, 7, 6]),
    case("h-all-later", True, 3, [[1, 50], [2, 60]], 100, [49, 0, 50, 60]),
    case("h-two-visits-leave-in-turn", True, 2, [[1, 1], [1, 4], [2, 2]], 3, [4, 5, 6, 7, 8]),
    case("h-limits", True, 10**5, [[10**5, BIG], [1, 0], [10**5, 0]], BIG, [BIG, 0, BIG - 1]),
    case("h-after-the-last-visit", True, 4, [[b, b] for b in range(1, 5)], 2, [BIG, 7, 6, 5, 4]),
]
for i, a in enumerate([(5, 20, 10, 30, 4), (10, 100, 60, 200, 12), (50, 300, 300, 300, 20), (100, 800, 800, BIG, BIG // 10), (700, 900, 900, 5000, 1500)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large-few-boxes", True, *rand(rng, 300, 1400, 1400, 99999, 9000)))
tests.append(case("h-large", True, *rand(rng, 10**5, 4800, 4800, 99999, 50000, 4000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
