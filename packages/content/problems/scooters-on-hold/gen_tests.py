"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a replay of the whole history at every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(minutes, calls):
    started, out = [], []  # started: (time, scooter) of every hold and extension that worked
    for method, time, *scooter in calls:
        on = {s for t, s in started if time < t + minutes}
        if method == "held":
            out.append(len(on))
            continue
        out.append((scooter[0] in on) == (method == "extend"))
        if out[-1]: started.append((time, scooter[0]))
    return out


def run(minutes, calls):
    o = mod.ScooterHolds(minutes)
    return [getattr(o, m)(*args) for m, *args in calls]


def case(id, hidden, minutes, calls, explanation=None):
    times = [c[1] for c in calls]
    assert 1 <= minutes <= 10**9 and len(calls) <= 10**5 and times == sorted(times), id
    assert all(0 <= x <= 10**9 for c in calls for x in c[1:]), id
    got = run(minutes, calls)
    assert got == brute(minutes, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [minutes], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, scooters, gap, weights=(4, 4, 2)):
    time, calls = 0, []
    for _ in range(n):
        time += rng.randint(0, gap)
        method = rng.choices(["hold", "extend", "held"], weights)[0]
        calls.append([method, time] + ([] if method == "held" else [rng.choice(scooters)]))
    return calls


rng = random.Random(1797)
for _ in range(400):
    minutes, calls = rng.randint(1, 9), rand(rng, 25, [1, 2, 3], rng.randint(1, 4))
    assert run(minutes, calls) == brute(minutes, calls)

tests = [
    case("s1", False, 10, [["hold", 1, 70], ["hold", 4, 25], ["extend", 8, 70], ["held", 13], ["held", 14], ["extend", 14, 25],
                           ["hold", 15, 70], ["hold", 18, 70], ["held", 27], ["held", 28]],
         "The hold of 70 is extended until 18. The hold of 25 is over at 14, so the call at 14 cannot extend it. At 18 scooter 70 is free and gets a new hold."),
    case("s2", False, 5, [["extend", 0, 3], ["held", 0], ["hold", 2, 3], ["hold", 6, 3], ["held", 6], ["held", 7]],
         "Scooter 3 is not on hold at 0. The hold from 2 lasts until 7, and the call at 6 does not make it any longer."),
    case("s3", False, 3, [["hold", 5, 1], ["hold", 5, 2], ["extend", 7, 1], ["extend", 7, 1], ["held", 8], ["extend", 9, 1], ["held", 11], ["held", 12]],
         "Scooter 2 is free again at 8. Scooter 1 is extended until 10 and then, at 9, until 12."),
    case("h-nothing-held", True, 1, [["held", 0], ["held", 10**9]]),
    case("h-one-minute", True, 1, [["hold", 0, 0], ["held", 0], ["extend", 0, 0], ["extend", 1, 0], ["hold", 1, 0], ["hold", 1, 0], ["held", 1], ["held", 2]]),
    case("h-far-end", True, 10**9, [["hold", 0, 10**9], ["hold", 1, 7], ["held", 10**9 - 1], ["extend", 10**9 - 1, 10**9], ["held", 10**9], ["hold", 10**9, 10**9], ["hold", 10**9, 8], ["held", 10**9]]),
    case("h-first-in-last-out", True, 10, [["hold", i, i] for i in range(5)] + [["extend", 5 + i, 4 - i] for i in range(5)] + [["held", t] for t in range(9, 21)]),
    case("h-extended-many-times", True, 4, [["hold", 0, 1], ["hold", 0, 2]] + [["extend", t, 1] for t in range(2, 60, 3)] + [["held", 60], ["held", 62], ["held", 63], ["extend", 63, 1]]),
    case("h-old-end-of-new-hold", True, 5, [["hold", 0, 1], ["extend", 3, 1], ["held", 5], ["extend", 8, 1], ["hold", 8, 1], ["held", 8], ["held", 12], ["held", 13]]),
    case("h-long-silence", True, 50, [["hold", i, i] for i in range(40)] + [["hold", 10**6, 5], ["held", 10**6]]),
]
for i, (n, scooters, gap, minutes) in enumerate([(30, 3, 3, 6), (150, 8, 2, 10), (400, 40, 2, 30), (500, 15, 1, 200)]):
    tests.append(case(f"h-rand-{i}", True, minutes, rand(rng, n, range(scooters), gap)))
tests.append(case("h-large", True, 1500, rand(rng, 1900, [rng.randint(0, 10**9) for _ in range(500)], 3)))
filling = [["hold", i // 4, 10**6 + i] for i in range(900)]
tests.append(case("h-many-held", True, 1000, filling + [["held", 300 + i] for i in range(600)] + [["held", 1100 + i] for i in range(150)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
