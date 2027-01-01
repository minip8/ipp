"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over every recorded alarm."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    log, out = [], []
    for name, args in calls:
        now = args[0]
        if name == "alarm":
            log.append(args); out.append(None)
        elif name == "recent":
            out.append([tank for t, tank, _ in log if t > now - 900])
        elif name == "thisHour":
            out.append([sum(t // 3600 == now // 3600 and l == level for t, _, l in log) for level in (1, 2, 3)])
        else:
            last = now // 60
            n = {m: sum(t // 60 == m for t, _, _ in log[-400:]) for m in range(last - 14, last + 1)}
            out.append([next((b - a for b in range(a + 1, last + 1) if n[b] > n[a]), 0) for a in range(last - 14, last + 1)])
    return out


def case(id, hidden, calls, explanation=None):
    calls = [(name, list(args)) for name, args in calls]
    times = [a[0] for _, a in calls]
    assert len(calls) <= 10**4 and times == sorted(times) and 0 <= times[0] and times[-1] <= 10**9, id
    assert all(1 <= a[1] <= 10**9 and 1 <= a[2] <= 3 for name, a in calls if name == "alarm"), id
    desk = mod.AlarmDesk()
    got = [getattr(desk, name)(*args) for name, args in calls]
    assert sum(len(g) for (name, _), g in zip(calls, got) if name == "recent") <= 10**5, id
    # The brute force looks at the last 400 alarms for busier, so no 15 minutes may hold more.
    alarms = [a[0] for name, a in calls if name == "alarm"]
    assert all(b - a >= 960 for a, b in zip(alarms, alarms[400:])), id
    assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": name, "args": args} for name, args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, start, gap, weights):
    """Bursts and lulls, so that neighbouring minutes differ. weights: alarm, recent, thisHour, busier."""
    t, pace, calls = start, gap, []
    for _ in range(n):
        if rng.random() < 0.1: pace = rng.choice([0, 1, gap, 3 * gap])
        t += rng.randint(0, pace)
        name = rng.choices(["alarm", "recent", "thisHour", "busier"], weights)[0]
        calls.append((name, [t, rng.randint(1, 40), rng.randint(1, 3)] if name == "alarm" else [t]))
    return calls


rng = random.Random(11)
ask = lambda t: [("recent", [t]), ("thisHour", [t]), ("busier", [t])]
ring = lambda t, k=1: [("alarm", [t + i, 1 + i, 1 + i % 3]) for i in range(k)]
tests = [
    case("s1", False, [("alarm", [3540, 7, 2]), ("alarm", [3590, 4, 1]), ("alarm", [3610, 7, 3]), ("thisHour", [3620]), ("recent", [3620]), ("busier", [3620]), ("recent", [4440])],
         "Only the alarm at 3610 is in the hour that began at 3600. At 4440 the alarm at 3540 is exactly 900 seconds old and no longer recent."),
    case("s2", False, [("alarm", [0, 5, 1]), ("alarm", [60, 5, 1]), ("alarm", [61, 9, 3]), ("alarm", [130, 2, 1]), ("alarm", [190, 5, 2]), ("alarm", [191, 5, 2]), ("alarm", [192, 8, 1]), ("busier", [200]), ("thisHour", [200])],
         "The first four minutes have 1, 2, 1 and 3 alarms. The first waits 1 minute, the second 2, the third 1, and the fourth has none after it. The 11 minutes before opening count as quiet, and for all of them the first busier minute is minute 0."),
    case("s3", False, [("alarm", [3000, 3, 2]), ("alarm", [3000, 1, 2]), ("thisHour", [3599]), ("thisHour", [3600]), ("recent", [3600])],
         "The hour ends at 3600, so its counts start again from zero, while both alarms are still less than 15 minutes old."),
    case("h-nothing", True, ask(0) + ask(10**9)),
    case("h-equal-minutes", True, [c for m in range(20) for c in ring(60 * m, 2)] + ask(1199) + ask(1200)),
    case("h-falling", True, [c for m in range(16) for c in ring(60 * m, 17 - m)] + ask(959)),
    case("h-rising", True, [c for m in range(16) for c in ring(60 * m, m + 1)] + ask(959)),
    case("h-edges", True, [("alarm", [59, 1, 1]), ("alarm", [60, 2, 2]), ("busier", [60]), ("busier", [899]), ("busier", [900]), ("recent", [958]), ("recent", [959]), ("recent", [960])]),
    case("h-growing-minute", True, [c for i in range(8) for c in [("alarm", [600 + i, i + 1, 3])] + ask(600 + i)]),
    case("h-hours-skipped", True, ring(7199, 1) + ask(7199) + ask(14400) + ring(14400, 3) + ask(14402) + ask(18000)),
    case("h-late", True, ring(10**9 - 1000, 5) + ring(10**9 - 100, 6) + ask(10**9 - 90) + ask(10**9)),
]
for i, (n, start, gap, weights) in enumerate([(40, 0, 60, (3, 1, 1, 1)), (200, 3000, 20, (3, 1, 1, 1)), (300, 500, 90, (2, 1, 1, 1)), (400, 10**6, 10, (5, 1, 1, 2))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, start, gap, weights)))
tests.append(case("h-large", True, rand(rng, 2000, 777, 25, (6, 0.5, 1, 1))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
