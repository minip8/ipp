"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that finds, for each entry, the sum of all entries that do not come after it."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(logs):
    entries = [(m, i, p, x) for i, log in enumerate(logs) for p, (m, x) in enumerate(log)]
    out = [None] * len(entries)
    for m, i, p, _ in entries:
        upto = [e[3] for e in entries if e[0] < m or e[0] == m and (e[1] < i or e[1] == i and e[2] <= p)]
        out[len(upto) - 1] = sum(upto)
    return out


def case(id, hidden, logs, explanation=None):
    got = mod.Solution().tankLevels(logs)
    if sum(map(len, logs)) <= 1000: assert got == brute(logs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "tankLevels", "args": [logs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, k, total, span, most):
    logs = [[] for _ in range(k)]
    for _ in range(total): rng.choice(logs).append([rng.randint(0, span), rng.randint(-most, most)])
    for log in logs: log.sort(key=lambda e: e[0])
    return logs


rng = random.Random(23)
for _ in range(1000):
    logs = rand(rng, rng.randint(1, 5), rng.randint(0, 12), rng.randint(0, 8), 9)
    assert mod.Solution().tankLevels(logs) == brute(logs), logs

B = 10**9
tests = [
    case("s1", False, [[[2, 50], [7, -20]], [], [[1, 10], [2, -30], [2, 5]]], "The litres in order are +10, +50, -30, +5 and -20, as in the table."),
    case("s2", False, [[[4, -3]], [[4, 8]], [[4, -1]]], "All in minute 4, so the pipes go by number: -3, then +8, then -1."),
    case("s3", False, [[[5, 9], [5, -9], [5, 1]]], "One pipe, three entries in the same minute, in the order of the log: 9, 0, 1."),
    case("h-none", True, []),
    case("h-all-empty", True, [[], [], []]),
    case("h-one-entry", True, [[], [[0, 0]], []]),
    case("h-one-after-another", True, [[[7, 1], [8, 2]], [[4, 10], [5, 20]], [[1, 100], [2, 200]]]),
    case("h-far-below", True, [[[i, -B] for i in range(6)], [[B, -B]]]),
    case("h-far-above", True, [[[B, B], [B, B]], [[0, B], [B, B]], [[B, B]]]),
]
for i, a in enumerate([(3, 12, 6, 20), (10, 60, 15, 100), (40, 200, 60, 1000), (5, 300, 30, B), (400, 300, B, B)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-many", True, rand(rng, 2500, 4500, 9999, 99)))
tests.append(case("h-large-few", True, rand(rng, 3, 1500, 9999, 99)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
