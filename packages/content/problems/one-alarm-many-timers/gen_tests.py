"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain table of timers that lists and sorts all due moments at each interrupt."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Table:
    def __init__(self): self.t = {}  # id -> [next due, period]

    def start(self, now, id, delay, period): self.t[id] = [now + delay, period]

    def cancel(self, id): return bool(self.t.pop(id, None))

    def alarm(self): return min((d for d, _ in self.t.values()), default=-1)

    def interrupt(self, now):
        hits = []
        for id, (due, period) in list(self.t.items()):
            if due > now: continue
            if period:
                moments = range(due, now + 1, period)
                self.t[id][0] = moments[-1] + period
            else:
                moments = [due]
                del self.t[id]
            hits += [(m, id) for m in moments]
        return [id for _, id in sorted(hits)]


def case(id, hidden, calls, explanation=None):
    a, b = mod.TimerService(), Table()
    got = [getattr(a, m)(*args) for m, *args in calls]
    assert got == [getattr(b, m)(*args) for m, *args in calls], id
    nows = [c[1] for c in calls if c[0] in ("start", "interrupt")]
    assert nows == sorted(nows) and sum(len(g) for g in got if isinstance(g, list)) <= 10**5, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ids, step, longest, repeat):
    now, calls = 0, []
    for _ in range(n):
        now += rng.randint(0, step)
        kind = rng.random()
        if kind < 0.4: calls.append(("start", now, rng.randint(1, ids), rng.randint(1, longest), rng.randint(1, longest) if rng.random() < repeat else 0))
        elif kind < 0.55: calls.append(("cancel", rng.randint(1, ids)))
        elif kind < 0.75: calls.append(("alarm",))
        else: calls.append(("interrupt", now))
    return calls


rng = random.Random(77)
for _ in range(1500): case("check", True, rand(rng, 40, rng.choice([2, 4, 10]), rng.choice([1, 3, 10]), rng.choice([3, 10, 40]), 0.5))

M = 10**9
# Many timers, then interrupts at which thousands of moments are due.
large = [("start", i // 8, i + 1, rng.randint(2000, 9000), rng.choice([0, 700, 1100, 2300])) for i in range(1500)]
large += [("cancel", rng.randint(1, 1500)) for _ in range(100)]
large += [c for t in range(3000, 15001, 3000) for c in (("interrupt", t), ("alarm",))]
# The same few timers are started again and again, so the queue fills with old entries.
restarts = [c for i in range(400) for c in (("start", i, i % 3 + 1, 500 - i, 0), ("alarm",))] + [("interrupt", 499), ("interrupt", 500), ("alarm",)]

tests = [
    case("s1", False, [("start", 0, 7, 50, 0), ("start", 10, 3, 20, 15), ("alarm",), ("interrupt", 30), ("alarm",), ("interrupt", 61), ("alarm",), ("cancel", 7), ("cancel", 3), ("alarm",)],
         "At tick 61 timer 3 was due at 45 and 60, and timer 7 in between at 50. Timer 3 is next due at 60 + 15."),
    case("s2", False, [("start", 5, 9, 10, 0), ("start", 5, 4, 10, 0), ("start", 6, 9, 30, 0), ("alarm",), ("interrupt", 14), ("interrupt", 15), ("alarm",)],
         "Starting timer 9 again moves it from 15 to 36, so only timer 4 is due at 15, and nothing is due at 14."),
    case("s3", False, [("start", 0, 8, 4, 4), ("start", 0, 2, 12, 0), ("interrupt", 12), ("cancel", 2), ("alarm",)],
         "Timer 8 was due at 4, 8 and 12. Both timers are due at 12, and the smaller id goes first."),
    case("h-empty", True, [("alarm",), ("interrupt", 0), ("cancel", 1), ("interrupt", M), ("alarm",)]),
    case("h-earlier-than-armed", True, [("start", 0, 1, 100, 0), ("alarm",), ("start", 1, 2, 10, 0), ("alarm",), ("start", 2, 3, 1, 0), ("alarm",), ("interrupt", 11), ("alarm",)]),
    case("h-cancel-then-restart-same-time", True, [("start", 0, 1, 10, 0), ("cancel", 1), ("start", 0, 1, 10, 0), ("interrupt", 10), ("cancel", 1), ("alarm",)]),
    case("h-replace-repeating-by-single", True, [("start", 0, 6, 5, 5), ("interrupt", 11), ("start", 12, 6, 8, 0), ("alarm",), ("interrupt", 40), ("alarm",)]),
    case("h-replace-by-later", True, [("start", 0, 1, 5, 0), ("start", 0, 2, 9, 0), ("start", 1, 1, 30, 0), ("alarm",), ("cancel", 2), ("alarm",), ("interrupt", 30), ("interrupt", 31)]),
    case("h-overdue-alarm", True, [("start", 0, 1, 5, 7), ("start", 50, 2, 1, 0), ("alarm",), ("interrupt", 51), ("alarm",)]),
    case("h-interleaved", True, [("start", 0, 5, 2, 3), ("start", 0, 4, 3, 2), ("start", 0, 3, 6, 6), ("interrupt", 30), ("alarm",)]),
    case("h-far", True, [("start", M, M, M, M), ("start", M, 1, 1, 0), ("alarm",), ("interrupt", M), ("cancel", 1), ("alarm",)]),
]
for i, a in enumerate([(60, 4, 4, 15, 0.5), (200, 10, 5, 60, 0.3), (300, 30, 10, 200, 0.6), (300, 200, 3, 900, 0.2), (300, 100, 10**6, 10**8, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [case("h-restarts", True, restarts), case("h-large", True, large)]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
for t in tests[:3]: print(t["expected"])
start = time.time(); s = mod.TimerService()
n = sum(len(r) for r in (getattr(s, m)(*a) for m, *a in large) if isinstance(r, list))
print(n, "go off in the large case,", round(time.time() - start, 3), "s")
