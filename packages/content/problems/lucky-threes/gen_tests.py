"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every path on short boards and a longest-path relaxation with trial division on longer ones."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def allowed(step):
    return step == 1 or (step % 10 == 3 and all(step % d for d in range(2, step)))


def every_path(points):
    last, scores, stack = len(points) - 1, [], [(0, points[0])]
    while stack:
        at, score = stack.pop()
        if at == last: scores.append(score)
        stack += [(to, score + points[to]) for to in range(at + 1, last + 1) if allowed(to - at)]
    return max(scores)


def relax(points):
    n = len(points)
    steps = [s for s in range(1, n) if allowed(s)]
    score = [points[0]] + [None] * (n - 1)
    for i in range(n):
        for s in steps:
            if i + s < n and (score[i + s] is None or score[i] + points[i + s] > score[i + s]):
                score[i + s] = score[i] + points[i + s]
    return score[-1]


def case(id, hidden, points, explanation=None):
    assert 1 <= len(points) <= 10**4 and all(-10**5 <= p <= 10**5 for p in points), id
    got = mod.Solution().bestScore(list(points))
    if len(points) <= 20: assert got == every_path(points), id
    if len(points) <= 1000: assert got == relax(points), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestScore", "args": [points]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lo, hi):
    return [rng.randint(lo, hi) for _ in range(n)]


rng = random.Random(33)
for _ in range(300):
    p = rand(rng, rng.randint(1, 18), -9, rng.choice([-1, 3, 9]))
    assert mod.Solution().bestScore(list(p)) == every_path(p) == relax(p)

tests = [
    case("s1", False, [4, -7, -2, 5, -9, -3, 6], "Squares 0, 3 and 6 give 4 + 5 + 6."),
    case("s2", False, [1, -4, 3], "The last square is two away and 2 is not lucky, so the counter has to stand on -4: 1 - 4 + 3."),
    case("s3", False, [2] + [-5] * 12 + [-1, 8], "A move of 13 squares and a move of one: 2 - 1 + 8."),
    case("h-one-square", True, [-6]),
    case("h-two-squares", True, [-100000, -100000]),
    case("h-all-good", True, [7] * 60),
    # 33, 63 and 93 end in 3 but are not primes; 7, 11 and 31 are primes that do not end in 3.
    case("h-not-33", True, [0] + [-50] * 32 + [10]),
    case("h-not-63", True, [0] + [-50] * 62 + [10]),
    case("h-not-31", True, [0] + [-50] * 30 + [10]),
    case("h-exactly-83", True, [0] + [-1000] * 82 + [10]),
    case("h-no-overshoot", True, [0, -9, -9, -9, -9, 1000, -9, 0]),
]
for i, (n, lo, hi) in enumerate([(20, -9, 9), (150, -100, 20), (600, -1000, 10), (1000, -100000, 60000)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, lo, hi)))
tests.append(case("h-long-jumps", True, [5] + [-90000 - rng.randint(0, 9) for _ in range(4998)] + [5]))
tests.append(case("h-largest-sum", True, [100000] * 3000))
tests.append(case("h-large", True, rand(rng, 10**4, -999, 300)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
