"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking every number to 1 without a cache."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def walk(n):
    if n < 1: return -1
    count = 0
    while n != 1:
        n = n // 2 if n % 2 == 0 else 3 * n + 1
        count += 1
    return count


def brute(args):
    if len(args) == 1: return walk(args[0])
    return min(range(args[0], args[1] + 1), key=lambda n: (-walk(n), n))


def case(id, hidden, calls, explanation=None):
    o = mod.Hailstone()
    got = [o.steps(*a) if len(a) == 1 else o.longest(*a) for a in calls]
    if sum(a[-1] - a[0] + 1 for a in calls) <= 20000: assert got == [brute(a) for a in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "steps" if len(a) == 1 else "longest", "args": a} for a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(16)
def singles(n, low, high): return [[rng.randint(low, high)] for _ in range(n)]


def ranges(n, high, width):
    firsts = [rng.randint(1, high - width) for _ in range(n)]
    return [[f, f + rng.randint(0, width)] for f in firsts]


def mixed(*groups):
    calls = [c for g in groups for c in g]
    rng.shuffle(calls)
    return calls


tests = [
    case("s1", False, [[6], [1], [-4], [1, 10], [12, 13]],
         "6, 3, 10, 5, 16, 8, 4, 2, 1 is 8 steps. From 1 to 10 the longest walk starts at 9, with 19 steps. 12 and 13 both take 9 steps, so the smaller one is returned."),
    case("s2", False, [[0], [8], [3], [3]], "0 is not allowed. 8, 4, 2, 1 is 3 steps, and 3, 10, 5, 16, 8, 4, 2, 1 is 7 steps, each time it is asked."),
    case("s3", False, [[5, 5], [1, 2], [2, 4]], "A range of one number has only one answer. 2 takes 1 step and 1 takes none. Of 2, 3 and 4, which take 1, 7 and 2 steps, 3 takes the most."),
    case("h-invalid", True, [[0], [-1], [-10**6], [1], [0]]),
    case("h-powers", True, [[2**k] for k in range(19, -1, -1)]),
    case("h-over-32-bits", True, [[113383], [704511], [837799], [159487], [10**6], [999999]]),
    case("h-all-small", True, [[n] for n in range(1, 200)]),
    case("h-ties", True, [[n, n + 1] for n in range(1, 150)] + [[n, n + 7] for n in range(1, 100)]),
    case("h-growing", True, [[1, n] for n in range(1, 120)]),
    case("h-rand-small", True, mixed(singles(150, -20, 300), ranges(150, 300, 20))),
    case("h-rand-mid", True, mixed(singles(300, -1000, 50000), ranges(60, 50000, 200))),
    case("h-rand-wide", True, mixed(singles(500, 1, 10**6), ranges(20, 10**6, 800))),
    case("h-many-single", True, singles(3000, 1, 10**6)),
    case("h-large-overlap", True, [[800001 + 7 * i, 837000 + 250 * i] for i in range(7)] + [[837799]]),
    case("h-large-from-one", True, [[1, 49990 + i] for i in range(6)]),
]
for t in tests: assert sum(a[1] - a[0] + 1 for a in (c["args"] for c in t["calls"]) if len(a) == 2) <= 300000, t["id"]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
