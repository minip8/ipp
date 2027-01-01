"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up the running machines second by second."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(runs):
    loads = [sum(w for on, off, w in runs if on <= s < off) for s in range(max(r[1] for r in runs) + 1)]
    peak = max(loads)
    answer = [peak]
    for s, load in enumerate(loads):
        if load != peak: continue
        if s == 0 or loads[s - 1] != load: answer.append(s)
        if loads[s + 1] != load: answer.append(s + 1)
    return answer


def case(id, hidden, runs, explanation=None):
    assert 1 <= len(runs) <= 2 * 10**4 and any(w > 0 for _, _, w in runs), id
    assert all(0 <= on < off <= 86400 and 0 <= w <= 10**4 for on, off, w in runs), id
    got = mod.Solution().peakTimes([list(r) for r in runs])
    if len(runs) * max(r[1] for r in runs) <= 10**6: assert got == brute(runs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "peakTimes", "args": [runs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(37)
def rand(n, day, longest, watts):
    runs = []
    for _ in range(n):
        on = rng.randint(0, day - 1)
        runs.append([on, min(day, on + rng.randint(1, longest)), rng.choice(watts)])
    return runs


def relay(day, count, watts):
    """Machines that take over from each other without a gap, all day long."""
    cuts = [0] + sorted(rng.sample(range(1, day), count - 1)) + [day]
    return [[a, b, watts] for a, b in zip(cuts, cuts[1:])]


for _ in range(800):
    runs = rand(rng.randint(1, 8), rng.choice([6, 15, 40]), rng.choice([3, 12]), [1, 2, 3, 0]) + [[2, 4, 1]]
    assert mod.Solution().peakTimes([list(r) for r in runs]) == brute(runs), runs

breaks = relay(86400, 4000, 700)
del breaks[500::900]  # a few gaps in the relay, which cut the range
large = breaks + relay(86400, 3000, 1300) + [[rng.randint(0, 300), rng.randint(86000, 86400), rng.randint(0, 50)] for _ in range(2500)]
rng.shuffle(large)
tests = [
    case("s1", False, [[10, 40, 300], [20, 30, 200], [30, 35, 200], [50, 60, 500], [55, 58, 0]],
         "The load is 500 from 20 to 30, from 30 to 35 and from 50 to 60. The first two touch and are one range."),
    case("s2", False, [[0, 8, 40], [5, 12, 60]], "Both machines run from 5 to 8 and draw 40 + 60."),
    case("s3", False, [[0, 4, 5], [4, 6, 9], [7, 9, 9]], "At second 4 the first machine is already off. Nothing runs from 6 to 7, so there are two ranges."),
    case("h-single", True, [[0, 86400, 10000]]),
    case("h-same-twice", True, [[3, 9, 50], [3, 9, 50]]),
    case("h-swap-of-two", True, [[0, 10, 30], [0, 10, 20], [10, 20, 45], [10, 15, 5], [15, 18, 5]]),
    case("h-false-peak", True, [[0, 5, 80], [5, 9, 70], [20, 22, 90]]),
    case("h-zero-watts", True, [[0, 30, 0], [10, 12, 1], [11, 20, 0]]),
    case("h-relay", True, [[20, 30, 7], [0, 10, 7], [10, 20, 7], [31, 40, 7]]),
    case("h-last-second", True, [[86399, 86400, 3], [0, 1, 3]]),
    case("h-greatest-sum", True, [[1, 86400, 10000]] * 500 + [[40000, 40001, 1]]),
]
for i, args in enumerate([(12, 30, 10, [1, 2]), (40, 60, 8, [5, 10]), (150, 400, 60, range(1, 50)), (1000, 86400, 20000, range(10001))]):
    tests.append(case(f"h-rand-{i}", True, rand(*args)))
tests.append(case("h-large", True, large))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
