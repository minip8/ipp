"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every number of runs of every job."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(times, pays, minutes):
    best = [0, 0, 0]

    def go(i, left, pay, kinds, most_runs):
        if i == len(times):
            if kinds <= 1: best[0] = max(best[0], pay)
            if most_runs <= 1: best[1] = max(best[1], pay)
            best[2] = max(best[2], pay)
            return
        runs = 0
        while runs * times[i] <= left:
            go(i + 1, left - runs * times[i], pay + runs * pays[i], kinds + (runs > 0), max(most_runs, runs))
            runs += 1

    go(0, minutes, 0, 0, 0)
    return best


def case(id, hidden, times, pays, minutes, explanation=None, small=False):
    assert 1 <= len(times) == len(pays) <= 200 and 0 <= minutes <= 5000, id
    assert all(1 <= t <= 10**4 for t in times) and all(1 <= p <= 10**9 for p in pays), id
    got = mod.Solution().bestPay(list(times), list(pays), minutes)
    if small: assert got == brute(times, pays, minutes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestPay", "args": [times, pays, minutes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lo, hi, minutes, spread):
    """Pay roughly follows the time, so that no job is an obvious choice."""
    times = [rng.randint(lo, hi) for _ in range(n)]
    return times, [t * 1000 + rng.randint(1, spread) for t in times], minutes


rng = random.Random(86)
for _ in range(3000):
    n = rng.randint(1, 5)
    case("small", True, [rng.randint(1, 12) for _ in range(n)], [rng.randint(1, 20) for _ in range(n)], rng.randint(0, 25), small=True)

tests = [
    case("s1", False, [30, 20, 45], [60, 45, 100], 70,
         "One job: job 1 three times. Each once: jobs 1 and 2. Any mix: job 0 once and job 1 twice.", small=True),
    case("s2", False, [6, 5, 5], [13, 10, 10], 10,
         "One job: job 1 twice pays 20; job 0 fits only once. Each once: jobs 1 and 2 pay 20. Mixing does not pay more here.", small=True),
    case("s3", False, [8, 15], [500, 900], 7, "Neither job can be finished in 7 minutes.", small=True),
    case("h-no-time", True, [1], [5], 0, small=True),
    case("h-single", True, [7], [3], 50, small=True),
    case("h-exact", True, [50], [3], 50, small=True),
    case("h-too-long-mixed", True, [10**4, 3, 51, 4], [10**9, 5, 10**9, 7], 50, small=True),
    case("h-all-fit", True, [5, 10, 15, 20], [1, 2, 3, 4], 50, small=True),
    case("h-overflow", True, [1, 2, 5000], [10**9, 10**9, 10**9], 5000),
    case("h-overflow-once", True, [25] * 200, [10**9 - i for i in range(200)], 5000),
    case("h-order-matters", True, [9, 4, 9, 4, 2], [95, 41, 95, 41, 18], 26, small=True),
]
for i, a in enumerate([(8, 5, 20, 47, 3000), (12, 10, 40, 97, 2000), (40, 20, 300, 999, 20000), (150, 1, 60, 1234, 900)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a), small=i < 2))
tests.append(case("h-large", True, *rand(rng, 200, 15, 400, 4999, 15000)))
tests.append(case("h-large-short-jobs", True, *rand(rng, 200, 3, 90, 5000, 4000)))
tests.append(case("h-large-long-jobs", True, *rand(rng, 200, 700, 6000, 5000, 400000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
