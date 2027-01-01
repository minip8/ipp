"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every way to pick one instrument per pupil."""
import itertools, json, math, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MOD = 10**9 + 7

def brute(likes, points):
    totals = [sum(points[j] for j in pick) for pick in itertools.product(*likes) if len(set(pick)) == len(pick)]
    return [len(totals) % MOD, max(totals, default=-1)]


def solve(likes, points):
    return mod.Solution().handOut([list(l) for l in likes], list(points))


def case(id, hidden, likes, points, explanation=None):
    got = solve(likes, points)
    if math.prod(map(len, likes)) <= 50000: assert got == brute(likes, points), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "handOut", "args": [likes, points]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, lo, hi, top):
    return [rng.sample(range(m), rng.randint(lo, min(hi, m))) for _ in range(n)], [rng.randint(0, top) for _ in range(m)]


rng = random.Random(1434)
for _ in range(1500):
    a = rand(rng, rng.randint(1, 5), rng.randint(1, 7), 0 if rng.random() < 0.2 else 1, 5, rng.choice([2, 50]))
    assert solve(*a) == brute(*a), a
# With every instrument liked by all, the count is m * (m - 1) * ... and the best total takes the top n.
everything = [list(range(40)) for _ in range(10)]
worth = [rng.randint(0, 10**6) for _ in range(40)]
assert solve(everything, worth) == [math.perm(40, 10) % MOD, sum(sorted(worth)[-10:])]

tests = [
    case("s1", False, [[0, 1], [1, 2], [1]], [5, 9, 2, 8], "Pupil 2 must get instrument 1, so pupil 0 gets 0 and pupil 1 gets 2: one way, worth 5 + 2 + 9. Nobody likes instrument 3."),
    case("s2", False, [[0, 1, 2], [0, 1, 2]], [4, 1, 3], "Three choices for pupil 0 and then two for pupil 1 make 6 ways. The best use instruments 0 and 2, worth 4 + 3."),
    case("s3", False, [[0, 1], [0, 1], [1, 0], [2, 3]], [7, 7, 7, 7], "Pupils 0, 1 and 2 like only two instruments between them, so one of them always goes without."),
    case("h-one", True, [[0]], [0]),
    case("h-likes-nothing", True, [[0, 1], []], [3, 4]),
    case("h-too-few", True, [[0], [0]], [10**6]),
    case("h-zero-points", True, [[0, 1], [1, 2]], [0, 0, 0]),
    case("h-not-greedy", True, [[0, 1], [0, 2], [2, 3]], [10, 9, 1, 8]),
    case("h-chain", True, [[i, i + 1] for i in range(10)], [i * i for i in range(11)]),
    case("h-last-pupil-blocked", True, [list(range(40)) for _ in range(8)] + [[17], [17]], [5] * 40),
]
for i, a in enumerate([(4, 6, 2, 4, 20), (6, 8, 2, 5, 100), (8, 12, 2, 3, 1000), (10, 12, 2, 4, 50), (10, 40, 3, 15, 10**6), (10, 40, 20, 35, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, everything, worth))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
