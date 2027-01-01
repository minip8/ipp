"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a log of every push in which older readings are skipped."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    log, out = [], []  # every reading not yet shown, in order of arrival
    for name, *args in calls:
        firsts = list(dict.fromkeys(s for s, _ in log))
        if name == "push":
            out.append(args[0] not in firsts); log.append(tuple(args))
        elif name == "size": out.append(len(firsts))
        elif not log: out.append([])
        else:
            s = firsts[0]
            out.append([s, [v for r, v in log if r == s][-1]])
            log = [e for e in log if e[0] != s]
    return out


def case(id, hidden, sensors, calls, explanation=None):
    o = mod.ReadingQueue(sensors)
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(calls) <= 1000: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [sensors], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, sensors, pushes, values):
    calls = []
    for _ in range(n):
        r = rng.random()
        if r < pushes: calls.append(("push", rng.randrange(sensors), rng.choice(values)))
        else: calls.append(("size",) if r > 0.95 else ("pop",))
    return calls


LOW, HIGH = -2**31, 2**31 - 1
pop, size = ("pop",), ("size",)
rng = random.Random(213)
tests = [
    case("s1", False, 4, [("push", 2, -5), ("push", 0, 13), ("push", 2, -7), size, pop, ("push", 2, -6), pop, pop, pop],
         "-7 replaces -5 and keeps the front place. After sensor 2 was shown, its next reading is a new entry behind sensor 0."),
    case("s2", False, 3, [("push", 1, 4), ("push", 1, 4), ("push", 1, 9), size, pop, size], "Three readings of one sensor take one place, and only the newest is shown."),
    case("s3", False, 2, [pop, ("push", 0, -1), ("push", 1, 0), ("push", 0, LOW), size, pop, pop, pop],
         "The smallest 32-bit integer is a reading like any other. The first and the last pop find nothing waiting."),
    case("h-one-sensor", True, 1, [size, ("push", 0, 1), ("push", 0, 2), pop, pop, ("push", 0, 2), ("push", 0, LOW), ("push", 0, HIGH), size, pop, size, pop]),
    case("h-all-waiting", True, 3, [("push", 2, 1), ("push", 1, 2), ("push", 0, 3), size, ("push", 2, 4), ("push", 0, 5), pop, ("push", 2, 6), size, pop, pop, pop, pop, size]),
    case("h-magic-values", True, 4, [("push", i, v) for i, v in enumerate([-1, 0, LOW, HIGH])] + [("push", i, v) for i, v in enumerate([0, -1, HIGH, LOW])] + [size] + [pop] * 5),
    case("h-same-value-again", True, 2, [("push", 0, 7), pop, ("push", 0, 7), ("push", 1, 7), ("push", 0, 7), pop, pop, pop]),
    case("h-many-sensors", True, 10**5, [("push", 99999, -3), ("push", 0, 3), ("push", 99999, -4), pop, pop, pop]),
    case("h-round-and-round", True, 3, [c for i in range(40) for c in (("push", i % 3, i), ("push", (i + 1) % 3, -i), pop)] + [size]),
]
for i, (n, s, p, v) in enumerate([(40, 3, 0.6, [-1, 0, 1]), (300, 5, 0.5, range(-9, 10)), (800, 30, 0.65, range(LOW, HIGH)), (700, 200, 0.8, range(-99, 100))]):
    tests.append(case(f"h-rand-{i}", True, s, rand(rng, n, s, p, v)))
order = list(range(1400)); rng.shuffle(order)
tests.append(case("h-large", True, 1400, [("push", s, -1) for s in order] + [("push", rng.choice(order[-50:]), rng.randint(-99, 99)) for _ in range(1200)] + [pop] * 300 + [size]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
