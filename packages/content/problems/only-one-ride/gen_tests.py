"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting every ride again for each question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ops):
    rides, out = [], []
    for op in ops:
        if op is None:
            out.append(next((p for p in rides if rides.count(p) == 1), -1))
        else:
            rides += op; out.append(None)
    return out


def case(id, hidden, ops, explanation=None):
    """An op is a list of passes to scan, or None for a question."""
    scans = [op for op in ops if op is not None]
    assert all(scans) and sum(map(len, scans)) <= 2 * 10**5 and len(ops) <= 10**5, id
    assert all(1 <= p <= 10**9 for s in scans for p in s), id
    gate = mod.LiftGate()
    got = [gate.first() if op is None else gate.scan(list(op)) for op in ops]
    if sum(map(len, scans)) <= 600: assert got == brute(ops), id
    calls = [{"method": "first", "args": []} if op is None else {"method": "scan", "args": [op]} for op in ops]
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, values, longest, ask):
    ops = []
    for _ in range(n):
        ops.append([rng.randint(1, values) for _ in range(rng.randint(1, longest))])
        ops += [None] * (rng.random() < ask)
    return ops + [None]


rng = random.Random(21)
Q = None
tests = [
    case("s1", False, [Q, [40, 7, 40, 9], Q, [12, 7], Q, Q, [9, 12], Q, [7, 3], Q],
         "7 is the earliest of 7 and 9, which have one ride each. After its second ride it is 9, and asking twice changes nothing. Then every pass has two rides, until 3 rides for the first time."),
    case("s2", False, [[5, 5, 5], Q, [8], Q, [5, 8], Q], "Pass 5 has three rides, and a fourth one later. Pass 8 is the answer only until its own second ride."),
    case("s3", False, [[3, 1, 2], Q, [1], Q, [3], Q], "Pass 3 rode first. When 1 comes back, 3 is still the earliest. When 3 comes back too, only 2 has a single ride."),
    case("h-nothing", True, [Q, Q]),
    case("h-third-ride", True, [[6], Q, [6], Q, [6], Q, [6, 4], Q, [6], Q]),
    case("h-big-numbers", True, [[10**9, 1, 10**9 - 1], Q, [10**9], Q, [1], Q, [10**9 - 1], Q]),
    case("h-one-by-one", True, [x for p in [2, 9, 2, 4, 9, 2, 5, 4, 5, 1] for x in ([p], Q)]),
    case("h-from-the-back", True, [list(range(1, 41))] + [x for p in range(40, 0, -1) for x in ([p], Q)]),
]
for i, a in enumerate([(12, 8, 3, 0.8), (40, 30, 4, 0.7), (60, 150, 8, 0.6), (200, 120, 2, 0.5), (30, 10**9, 9, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))

# Nearly every pass rides twice before most of the questions come.
passes = rng.sample(range(1000, 10000), 9000)
again = passes[:-60]; rng.shuffle(again)
ops = [passes] + [again[i:i + 1000] for i in range(0, len(again), 1000)]
late = passes[-60:]
for i in range(2400):
    ops.append(Q)
    if i % 50 == 49: ops.append([late[i // 50]])
tests.append(case("h-large", True, ops))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
