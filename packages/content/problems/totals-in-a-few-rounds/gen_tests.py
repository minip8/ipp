"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against what each card must hold: the sum of a stretch whose length is the lowest set bit of its
number (counted from 1) after going up, and the sum of all cards before it after going down."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(points):
    m = next(2**k for k in range(18) if 2**k >= len(points))
    before = [0, *itertools.accumulate(points + [0] * (m - len(points)))]
    up = [before[i] - before[i - (i & -i)] for i in range(1, m + 1)]
    return [up, before[:m], before[1:len(points) + 1]]


def case(id, hidden, points, explanation=None):
    assert 1 <= len(points) <= 10**5 and all(abs(p) <= 10**9 for p in points)
    got = mod.Solution().scan(list(points))
    assert got == brute(points), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "scan", "args": [points]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(8)
rand = lambda n, top: [rng.randint(-top, top) for _ in range(n)]
tests = [
    case("s1", False, [4, -2, 7, 1, 3, 5], "The table shows the cards after every round. The last list adds the points to the first six cards: 0 + 4, 4 - 2, 2 + 7, 9 + 1, 10 + 3, 13 + 5."),
    case("s2", False, [6], "One card and no rounds. The card is set to 0, and the player adds their 6 points again."),
    case("s3", False, [5, 1, 2, 8], "Four players need no extra cards. Going up gives 5, 6, 2, 10 and then 5, 6, 2, 16. Going down gives 5, 0, 2, 6 and then 0, 5, 6, 8."),
    case("h-two", True, [-3, 9]),
    case("h-three", True, [1, 10, 100]),
    case("h-five", True, [1, 10, 100, 1000, 10000]),
    case("h-zeros", True, [0] * 9),
    case("h-big", True, [10**9] * 33),
    case("h-big-negative", True, [-10**9] * 64),
]
for n in (7, 8, 16, 17, 100, 255, 512):
    tests.append(case(f"h-rand-{n}", True, rand(n, 10 ** rng.randint(1, 9))))
tests.append(case("h-large", True, rand(4097, 99)))
for n in range(1, 140):  # only checked, not written out
    case("check", True, rand(n, 50))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
