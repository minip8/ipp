"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over every accepted request."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(limits, reqs):
    log, out = [], []
    for time, keys in reqs:
        ok = all(sum(t > time - w and k[j] == keys[j] for t, k in log) < most for j, (most, w) in enumerate(limits))
        if ok: log.append((time, keys))
        out.append(ok)
    return out


def case(id, hidden, limits, reqs, explanation=None):
    o = mod.MultiLimiter([list(l) for l in limits])
    got = [o.allow(t, list(k)) for t, k in reqs]
    if len(reqs) <= 1000: assert got == brute(limits, reqs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [limits], "calls": [{"method": "allow", "args": [t, k]} for t, k in reqs], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, props, values, gap, most, window):
    limits = [[rng.randint(1, most), rng.randint(1, window)] for _ in range(props)]
    t, reqs = 0, []
    for _ in range(n):
        t += rng.randint(0, gap); reqs.append((t, [rng.randrange(values) for _ in range(props)]))
    return limits, reqs


rng = random.Random(9)
tests = [
    case("s1", False, [[2, 10], [3, 10]], [(1, [5, 5]), (2, [5, 5]), (3, [5, 5]), (4, [6, 5]), (5, [7, 5]), (11, [5, 5])],
         "The request at time 3 is rejected by property 0 and leaves no trace in property 1. At time 11 the one from time 1 no longer counts for either."),
    case("s2", False, [[1, 5]], [(0, [1]), (4, [1]), (5, [1]), (5, [2])], "At time 5 the request from time 0 is exactly five seconds old and no longer counts."),
    case("s3", False, [[1, 100], [1, 100]], [(1, [1, 2]), (2, [2, 1]), (3, [1, 3])],
         "Value 1 in property 0 and value 1 in property 1 are unrelated, so the second request passes; the third repeats value 1 in property 0."),
    case("h-last-rule-rejects", True, [[2, 50], [2, 50], [1, 50]], [(1, [1, 1, 1]), (2, [1, 1, 1]), (3, [1, 1, 1]), (4, [1, 1, 2]), (5, [1, 1, 3])]),
    case("h-same-time", True, [[3, 1]], [(7, [0])] * 5 + [(8, [0])] * 5),
    case("h-late", True, [[1, 10**9]], [(0, [10**9]), (10**9 - 1, [10**9]), (10**9, [10**9])]),
]
for i, a in enumerate([(30, 2, 2, 2, 3, 6), (200, 3, 4, 2, 4, 20), (600, 4, 6, 1, 8, 60), (1000, 10, 30, 1, 12, 100), (1000, 1, 1, 1, 50, 200)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2500, 4, 40, 1, 80, 1000)))
tests.append(case("h-large-one-key", True, [[1500, 2000]], [(i, [1]) for i in range(2800)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
