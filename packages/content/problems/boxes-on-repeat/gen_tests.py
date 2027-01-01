"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against looking at every subscription on every single day."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    today, offers, next_day, log, out = 0, {}, {}, [], []
    def charge(key):
        log.append([today, *key, offers[key[1]][0]])
        next_day[key] = today + offers[key[1]][1]
    for name, *args in calls:
        if name == "offer":
            out.append(args[0] not in offers)
            offers[args[0]] = args[1:]
        elif name == "subscribe":
            out.append(args[1] in offers and tuple(args) not in next_day)
            if out[-1]: charge(tuple(args))
        elif name == "cancel":
            out.append(tuple(args) in next_day)
            if out[-1]: del next_day[tuple(args)]
        elif name == "advance":
            before = len(log)
            for _ in range(args[0]):
                today += 1
                for key in sorted(next_day):
                    if next_day[key] == today: charge(key)
            out.append(log[before:])
        else:
            out.append(sum(row[3] for row in log if row[1] == args[0]))
    return out


def case(id, hidden, calls, explanation=None):
    days, rows = sum(c[1] for c in calls if c[0] == "advance"), 0
    assert len(calls) <= 3 * 10**4 and days <= 10**9, id
    for name, *args in calls:
        assert all(1 <= a <= 10**9 for a in args) and (name != "offer" or args[1] <= 10**6), id
    o = mod.BoxShop()
    got = [getattr(o, name)(*args) for name, *args in calls]
    assert sum(len(g) for g in got if isinstance(g, list)) <= 3 * 10**4, id
    if days <= 3000 and len(calls) <= 1000: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, houses, boxes, every, jump, prices=900):
    def offer(box): return (O, box, rng.randint(1, prices), rng.randint(1, every))
    calls = [offer(b) for b in range(1, boxes + 1)]
    for _ in range(n):
        house, box = rng.randint(1, houses), rng.randint(1, boxes + (rng.random() < 0.05))
        r = rng.random()
        if r < 0.06: calls.append(offer(rng.randint(1, boxes)))
        elif r < 0.40: calls.append((S, house, box))
        elif r < 0.60: calls.append((C, house, box))
        elif r < 0.85: calls.append((A, rng.randint(1, jump)))
        else: calls.append((T, house))
    return calls + [(T, h) for h in range(1, min(houses, 20) + 1)]


rng = random.Random(83)
O, S, C, A, T = "offer", "subscribe", "cancel", "advance", "total"
B = 10**9
tests = [
    case("s1", False, [(O, 1, 500, 7), (O, 2, 300, 3), (S, 40, 1), (S, 40, 2), (A, 6), (O, 1, 450, 10), (C, 40, 2), (A, 11), (T, 40)],
         "500 + 300 on day 0, 300 on days 3 and 6, and after the change 450 on days 7 and 17: 2300 in total."),
    case("s2", False, [(O, 5, 100, 10), (S, 1, 5), (A, 4), (C, 1, 5), (C, 1, 5), (S, 1, 5), (A, 6), (A, 4), (T, 1)],
         "The house cancels on day 4 and subscribes again on the same day. Nothing is due on day 10 any more; the next charge comes on day 14. Total: days 0, 4 and 14."),
    case("s3", False, [(S, 9, 3), (O, 3, 200, 2), (O, 1, 50, 4), (S, 9, 3), (S, 9, 1), (S, 2, 3), (S, 9, 3), (A, 4), (T, 2), (T, 7)],
         "Box 3 is not offered at first. On day 4 house 2 comes before house 9, and for house 9 box 1 comes before box 3. House 7 never had a charge."),
    case("h-empty", True, [(A, 1), (T, 1), (C, 1, 1), (S, 1, 1), (A, B - 1)]),
    case("h-same-day-again", True, [(O, 1, 10, 5), (S, 1, 1), (C, 1, 1), (S, 1, 1), (C, 1, 1), (S, 1, 1), (T, 1), (A, 5), (A, 5), (T, 1)]),
    case("h-cancel-on-due-day", True, [(O, 1, 10, 5), (S, 1, 1), (A, 5), (C, 1, 1), (A, 20), (S, 1, 1), (A, 4), (C, 1, 1), (A, 1), (T, 1)]),
    case("h-offer-changes-twice", True, [(O, 1, 10, 30), (S, 1, 1), (O, 1, 20, 2), (A, 29), (O, 1, 30, 4), (A, 1), (O, 1, 40, 1), (A, 3), (A, 1), (A, 3), (T, 1)]),
    case("h-long-jump", True, [(O, 7, 10**6, 1), (O, 8, 999_999, B), (O, 9, 1, 3 * 10**8), (S, 1, 8), (S, 1, 9), (S, 2, 9), (A, B - 200), (S, B, 7), (A, 199), (A, 1), (T, 1), (T, 2), (T, B)]),
    case("h-many-in-one-jump", True, [(O, 1, 7, 1), (O, 2, 11, 2), (O, 3, 13, 3), (S, 3, 1), (S, 2, 2), (S, 1, 3), (S, 2, 1), (A, 60), (T, 1), (T, 2), (T, 3)]),
]
for i, a in enumerate([(40, 2, 2, 6, 5), (150, 3, 3, 12, 6), (400, 8, 4, 60, 10), (400, 30, 10, 200, 9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-gaps", True, rand(rng, 600, 200, 20, 3 * 10**8, 4 * 10**6, 10**6)))
large = [(O, b, rng.randint(1, 10**6), rng.randint(20_000, 400_000)) for b in range(1, 41)]
large += [(S, h, b) for h in range(1, 61) for b in rng.sample(range(1, 41), 20)]
large += [(A, rng.randint(1, 300)) for _ in range(780)] + [(T, h) for h in range(1, 61)]
tests.append(case("h-large", True, large))
if __name__ == "__main__":
    (here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
    print(len(tests), "tests")
