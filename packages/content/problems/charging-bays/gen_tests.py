"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a second-by-second simulation with exact fractions that recomputes each round from scratch."""
import json, random, importlib.util, pathlib
from collections import Counter
from fractions import Fraction
from math import floor

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(bays, air, loss, fan, calls):
    clock, out = 0, []
    temp, power, off = [0] * bays, [0] * bays, [False] * bays
    asked, fans, last = {}, set(), [0] * bays
    shares = lambda fans: [0 if b in fans or not temp[b] else floor(Fraction(temp[b], sum(temp[x] for x in range(bays) if x not in fans)) * max(0, air - loss * len(fans))) for b in range(bays)]
    share = shares(fans)
    for name, *args in calls:
        if name == "setPower": asked[args[0]] = args[1]; out.append(None); continue
        if name == "temperature": out.append(temp[args[0]]); continue
        for clock in range(clock + 1, args[0] + 1):
            temp = [max(0, temp[b] + power[b] - (fan if b in fans else share[b])) for b in range(bays)]
        for b in range(bays):
            if temp[b] >= 90: off[b], power[b] = True, 0
        for b in range(bays):
            if b in asked and not (off[b] and temp[b] >= 40): off[b], power[b] = False, asked.pop(b)
        fans, new = set(), {None}
        while new:
            fans |= new - {None}
            share = shares(fans)
            new = {b for b in range(bays) if b not in fans and not off[b] and temp[b] + 10 * (power[b] - share[b]) >= 90}
        status = [2 if off[b] else int(b in fans) for b in range(bays)]
        out.append([[b, s] for b, s in enumerate(status) if s != last[b]])
        last = status
    return out


def case(id, hidden, ctor, calls, explanation=None):
    o = mod.ChargingHall(*ctor)
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(calls) <= 700 and max([c[1] for c in calls if c[0] == "tick"], default=0) <= 20000: assert got == brute(*ctor, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": list(ctor), "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, bays, top, gap):
    time, calls = -1, []
    for _ in range(n):
        r = rng.random()
        if r < 0.5: calls.append(("setPower", rng.randrange(bays), rng.randint(0, top)))
        elif r < 0.85: time += rng.randint(1, gap); calls.append(("tick", time))
        else: calls.append(("temperature", rng.randrange(bays)))
    return calls


P, T, D = "setPower", "tick", "temperature"
rng = random.Random(12)
for _ in range(400):
    bays = rng.randint(1, 6)
    case("check", True, (bays, rng.randint(0, 40), rng.randint(0, 8), rng.randint(0, 20)), rand(rng, 40, bays, rng.choice([8, 15, 30]), rng.choice([3, 10])))
tests = [
    case("s1", False, (2, 6, 2, 8), [(P, 0, 10), (P, 1, 3), (T, 0), (T, 10), (P, 1, 20), (T, 13), (D, 1), (T, 19), (P, 1, 2), (T, 29), (T, 35)],
         "The example of the statement: bay 1 overheats at 99, cools down by the 4 degrees per second that bay 0's fan leaves in the air, and is on again at 35."),
    case("s2", False, (3, 20, 10, 5), [(P, 0, 4), (P, 1, 4), (P, 2, 4), (T, 0), (T, 10), (D, 0), (P, 0, 12), (T, 11), (D, 2), (T, 12), (D, 2)],
         "At time 11 the bays are at 38 and each has a share of 6. Bay 0 asks for 12 and would reach 38 + 60 = 98, so it gets a fan. That leaves 10 in the air for the other two: 5 each, still more than their power of 4."),
    case("s3", False, (1, 0, 0, 0), [(P, 0, 9), (P, 0, 8), (T, 5), (D, 0), (T, 16), (D, 0), (T, 17), (D, 0), (P, 0, 1), (T, 100), (D, 0)],
         "The request for 8 replaces the one for 9 and starts at time 5. At time 16 the bay is at 88 and gets a fan, which is of no use here as it cools by 0. At 96 the bay is switched off, and without any cooling it never gets below 40 again."),
    case("h-exact-limits", True, (2, 0, 0, 10), [(P, 0, 9), (P, 1, 8), (T, 0), (P, 0, 50), (T, 1), (T, 2), (T, 3), (D, 0), (D, 1), (P, 1, 90), (T, 4), (T, 5), (D, 1)]),
    case("h-back-on-below-40", True, (1, 1, 0, 0), [(P, 0, 100), (T, 0), (T, 1), (D, 0), (P, 0, 0), (T, 61), (D, 0), (T, 62), (D, 0), (T, 70), (D, 0)]),
    case("h-request-waits", True, (2, 9, 0, 3), [(P, 0, 60), (T, 1), (P, 0, 7), (T, 3), (T, 5), (P, 0, 5), (T, 9), (T, 10), (T, 11), (T, 12), (T, 30), (D, 0)]),
    case("h-off-without-request", True, (1, 30, 0, 0), [(P, 0, 90), (T, 0), (T, 1), (T, 3), (T, 10), (D, 0), (P, 0, 3), (T, 11), (T, 20), (D, 0)]),
    case("h-cascade", True, (6, 60, 15, 12), [(P, b, 5 + b) for b in range(6)] + [(T, 0), (T, 6)] + [(P, b, 10 + 2 * b) for b in range(6)] + [(T, 7), (T, 9), (T, 11), (T, 14)] + [(D, b) for b in range(6)]),
    case("h-no-air-left", True, (3, 10, 100, 1), [(P, 0, 30), (P, 1, 5), (T, 1), (T, 2), (T, 3), (T, 4), (T, 20), (D, 0), (D, 1), (D, 2)]),
    case("h-huge", True, (2, 1000, 0, 999), [(P, 0, 1000), (P, 1, 1), (T, 0), (T, 1), (P, 1, 1000), (T, 2), (T, 80), (T, 90), (T, 10**6 - 5), (D, 0), (D, 1), (T, 10**6), (D, 0), (D, 1)]),
    case("h-overflow", True, (3, 900, 900, 0), [(P, 0, 1000), (P, 1, 1000), (T, 0), (T, 900000), (D, 0), (D, 1), (T, 950000), (D, 0), (T, 10**6), (D, 0), (D, 1)]),
]
assert tests[1]["expected"][4:] == [[], 40, None, [[0, 1]], 38, [], 37] or print(tests[1]["expected"])
for i, (n, bays, air, loss, fan, top, gap) in enumerate([(60, 2, 8, 2, 7, 12, 8), (200, 5, 30, 4, 12, 18, 8), (500, 12, 80, 5, 15, 25, 6), (700, 30, 300, 9, 14, 20, 9), (600, 8, 1000, 1000, 1000, 1000, 3)]):
    tests.append(case(f"h-rand-{i}", True, (bays, air, loss, fan), rand(rng, n, bays, top, gap)))
tests.append(case("h-large", True, (200, 1000, 6, 14), rand(rng, 2000, 200, 20, 7)))
print({t["id"]: dict(Counter(s for r in t["expected"] if isinstance(r, list) for _, s in r)) for t in tests})
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
