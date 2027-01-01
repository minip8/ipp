"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a sorted list of all numbers."""
import json, math, random, importlib.util, pathlib
from bisect import insort

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
assert math.log2(2**49 - 1) == 49  # claimed in notes.md


def brute(ops):
    seen, out = [], []
    for x in ops:
        if x:
            insort(seen, x); out.append(None)
        elif not seen: out.append(0)
        else:
            median, p = seen[(len(seen) - 1) // 2], 1
            for _ in range(60):
                if p * 2 <= median: p *= 2
            out.append(p)
    return out


def case(id, hidden, ops, explanation=None):  # ops: a number to add, or 0 for a query
    o = mod.RoughMiddle()
    got = [o.add(x) if x else o.middle() for x in ops]
    assert got == brute(ops), id
    calls = [{"method": "add", "args": [x]} if x else {"method": "middle", "args": []} for x in ops]
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, draw, ask=0.5):
    return [0 if rng.random() < ask else draw() for _ in range(n)]


rng = random.Random(325)
B = 10**15
spread = lambda top: (lambda: rng.randint(1, 2 ** rng.randint(1, top)))
tests = [
    case("s1", False, [0, 10, 1, 6, 0, 1, 0, 8, 300, 0],
         "The medians are 6, then 1, then 6 again. 6 is at least 4 and less than 8."),
    case("s2", False, [7, 0, 8, 0, 8, 0, 9, 0],
         "The medians are 7, 7, 8 and 8. 7 is below 8, so the answer is 4 at first. 8 itself belongs to the numbers from 8 to 15."),
    case("s3", False, [1, 1, 1, 1000, 1000, 0, 1000, 1000, 0],
         "With five numbers the third smallest is 1. With seven the fourth smallest is 1000, which lies between 512 and 1024."),
    case("h-empty", True, [0, 0]),
    case("h-single-largest", True, [B, 0]),
    case("h-even-far", True, [1, B, 0, B, 0, 1, 0, 1, 0]),
    case("h-powers", True, [v for k in range(50) for v in (2**k, 0)]),
    case("h-below-powers", True, [v for k in range(49, 0, -1) for v in (2**k - 1, 0)]),
    case("h-log-trap", True, [2**49 - 1, 0, 2**48 - 1, 2**48 - 1, 0, 2**49, 2**49, 2**49, 0]),
    case("h-not-most-common", True, [1, 1, 1, 2, 3, 4, 5, 8, 9, 0, 16, 17, 0]),
    case("h-repeats", True, [5] * 20 + [0] + [3] * 20 + [0] + [3, 0] + [5, 5, 0]),
    case("h-rand-small", True, rand(rng, 120, lambda: rng.randint(1, 20))),
    case("h-rand-spread", True, rand(rng, 300, spread(49))),
    case("h-rand-edges", True, rand(rng, 300, lambda: max(1, 2 ** rng.randint(0, 49) - rng.randint(0, 1)))),
    case("h-rising", True, [v for i in range(1, 300) for v in (i * i * i, 0)]),
]
for i in range(1500):  # checked against the sorted list only
    case(f"check-{i}", True, rand(rng, 30, spread(rng.choice([3, 6, 49]))))
tests.append(case("h-large", True, rand(rng, 3600, spread(49), 0.4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][-1] for t in tests])
