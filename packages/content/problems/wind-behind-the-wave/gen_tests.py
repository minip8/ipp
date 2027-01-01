"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look through all wind reports for every wave."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(waves, winds):
    out = []
    for time, beach in waves:
        fits = [(t, j, speed) for j, (t, b, speed) in enumerate(winds) if b == beach and t <= time]
        out.append(max(fits)[2] if fits else -1)
    return out


def case(id, hidden, waves, winds, explanation=None):
    for log, fields in ((waves, 2), (winds, 3)):
        assert len(log) <= 10**5 and all(len(r) == fields and all(0 <= x <= 10**9 for x in r) for r in log), id
        assert all(a[0] <= b[0] for a, b in zip(log, log[1:])), id
    got = mod.Solution().windAtWaves([list(w) for w in waves], [list(w) for w in winds])
    if len(waves) * len(winds) <= 10**6: assert got == brute(waves, winds), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "windAtWaves", "args": [waves, winds]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, beaches, span, fastest=60):
    names = rng.sample(range(10 * beaches), beaches)
    times = lambda k: sorted(rng.randint(0, span) for _ in range(k))
    return [[t, rng.choice(names)] for t in times(n)], [[t, rng.choice(names), rng.randint(0, fastest)] for t in times(m)]


rng = random.Random(419)
for _ in range(2000):  # many small inputs, not stored
    case("check", True, *rand(rng, rng.randint(0, 8), rng.randint(0, 12), rng.randint(1, 4), rng.choice([3, 10, 40]), 5))

BIG = 10**9
tests = [
    case("s1", False, [[5, 1], [8, 2], [9, 1], [12, 3]], [[2, 1, 14], [7, 1, 20], [8, 2, 0], [10, 1, 31], [15, 3, 9]],
         "The wave at 8 gets speed 0 from the report at exactly 8. The only report of beach 3 comes after its wave."),
    case("s2", False, [[4, 6], [4, 6], [6, 6]], [[4, 6, 11], [4, 6, 17]],
         "Both reports have time 4, so the last one in the log, 17, replaces 11. It is still the latest at time 6."),
    case("s3", False, [[3, 1], [20, 2]], [[1, 2, 8], [3, 2, 25]],
         "Beach 1 has no report at all, and for beach 2 the one from time 3 is the latest."),
    case("h-no-winds", True, [[1, 1], [2, 2]], []),
    case("h-no-waves", True, [], [[1, 1, 5]]),
    case("h-both-empty", True, [], []),
    case("h-all-later", True, [[0, 0], [1, 0], [2, 1]], [[3, 0, 9], [3, 1, 9]]),
    case("h-zeros", True, [[0, 0], [0, 1]], [[0, 0, 0]]),
    case("h-limits", True, [[0, BIG], [BIG - 1, BIG], [BIG, BIG], [BIG, BIG - 1]], [[0, BIG, BIG], [BIG, BIG, 1], [BIG, BIG - 1, BIG]]),
    case("h-old-report", True, [[BIG, 7]], [[0, 7, 33]] + [[t, 8, t] for t in range(1, 60)]),
    case("h-one-moment", True, [[5, b % 4] for b in range(12)], [[5, b % 3, b] for b in range(20)]),
]
for i, a in enumerate([(12, 10, 2, 20), (60, 40, 5, 30), (200, 300, 20, 2000), (400, 100, 90, 500)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 3600, 3600, 12, 99999)))
waves, winds = rand(rng, 2500, 2500, 1200, 99999)
tests.append(case("h-large-many-beaches", True, waves, winds))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
