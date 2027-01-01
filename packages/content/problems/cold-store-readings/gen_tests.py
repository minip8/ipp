"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against sorting the last readings for every report."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(size, drop, calls):
    log, out = [], []
    for name, *args in calls:
        last = sorted(log[-size:])
        kept = last[:max(0, len(last) - drop)]
        if name == "record": log.append(args[0]); out.append(None)
        elif name == "highest": out.append(last[-1])
        elif name == "average": out.append(math.floor(Fraction(sum(last), len(last))))
        else: out.append(math.floor(Fraction(sum(kept), len(kept))) if kept else 0)
    return out


def run(size, drop, calls):
    o = mod.ColdStore(size, drop)
    return [getattr(o, name)(*args) for name, *args in calls]


def case(id, hidden, size, drop, calls, explanation=None):
    got = run(size, drop, calls)
    assert got == brute(size, drop, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [size, drop], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


REPORTS = [("highest",), ("average",), ("steadyAverage",)]

def full(values):
    return [c for v in values for c in [("record", v)] + REPORTS]


def mixed(rng, n, value, records):
    calls = [("record", value(0))]
    for i in range(1, n):
        calls.append(("record", value(i)) if rng.random() < records else rng.choice(REPORTS))
    return calls


rng = random.Random(339)
for _ in range(400):
    size = rng.randint(1, 7); drop = rng.randint(0, size); top = rng.choice([2, 9, 50])
    calls = full([rng.randint(-top, top) for _ in range(25)])
    assert run(size, drop, calls) == brute(size, drop, calls)
H, A, S = REPORTS
R = lambda v: ("record", v)
tests = [
    case("s1", False, 4, 1, [R(-20), S, R(-18), R(-3), R(-19), H, A, S, R(-21), A, S],
         "The first steady mean has nothing left to count. At the end -18, -3, -19 and -21 count, and the steady mean leaves out -3."),
    case("s2", False, 3, 1, [R(5), R(5), R(2), H, S, R(1), H, S, R(0), H, S],
         "Of 5, 5 and 2 only one 5 is left out: 7 / 2 is rounded down to 3. Then 5, 2 and 1 count, and last 2, 1 and 0."),
    case("s3", False, 2, 0, [R(-2), R(-3), A, S, R(-4), A, S, H],
         "Nothing is left out, so both means agree: -2.5 and then -3.5, both rounded down."),
    case("h-size-one", True, 1, 0, full([7, -7, 0, 3])),
    case("h-drop-all", True, 3, 3, full([4, 9, -2, 5, 5, -8])),
    case("h-ask-first", True, 5, 2, [S, R(-1), S, R(-1), S, R(-1), S]),
    case("h-falling", True, 4, 2, full(range(30, -30, -3))),
    case("h-rising", True, 4, 2, full(range(-30, 30, 3))),
    case("h-equal", True, 5, 2, full([6] * 12 + [5] * 7)),
    case("h-never-full", True, 10**5, 3, full([10**4, -10**4, 10**4, 9, 8, 10**4, 7, -10**4])),
]
for i, (n, size, drop, top, records) in enumerate([(80, 5, 2, 3, 0.5), (300, 12, 4, 100, 0.5), (500, 40, 39, 20, 0.7), (500, 50, 1, 10**4, 0.7)]):
    tests.append(case(f"h-rand-{i}", True, size, drop, mixed(rng, n, lambda i: rng.randint(-top, top), records)))
tests.append(case("h-rising-long", True, 200, 60, mixed(rng, 900, lambda i: i - 450, 0.8)))
tests.append(case("h-large", True, 1000, 300, mixed(rng, 2550, lambda i: rng.randint(-10**4, 10**4), 0.7)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
