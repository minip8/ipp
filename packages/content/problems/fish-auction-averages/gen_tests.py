"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over every message received so far."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    log, out = [], []
    for c in calls:
        if len(c) == 5:
            fresh = all(f != c[0] or n < c[1] for f, n, *_ in log)
            if fresh: log.append(c)
            out.append(fresh)
        else:
            fish, now, window = c
            lots = [(p, k) for f, _, t, p, k in log if f == fish and now - t < window]
            out.append(sum(p * k for p, k in lots) // sum(k for _, k in lots) if lots else -1)
    return out


def case(id, hidden, calls, explanation=None):
    """A call with five arguments is a sale, one with three asks for an average."""
    times = [c[2] if len(c) == 5 else c[1] for c in calls]
    assert times == sorted(times), id
    o = mod.FishAuction()
    got = [(o.sale if len(c) == 5 else o.average)(*c) for c in calls]
    assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "sale" if len(c) == 5 else "average", "args": c} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, kinds, gap, asks, stale, window, price, kilos):
    """asks, stale: shares of queries and of old numbers among the sales"""
    now, last, calls = rng.randint(0, 5), dict.fromkeys(kinds, 0), []
    for _ in range(n):
        now += rng.randint(0, gap); fish = rng.choice(kinds)
        if rng.random() < asks: calls.append((fish, now, rng.randint(1, window))); continue
        if last[fish] and rng.random() < stale: number = rng.randint(max(1, last[fish] - 5), last[fish])
        else: number = last[fish] = last[fish] + rng.choice([1, 1, 1, 2, 7])
        calls.append((fish, number, now, rng.randint(1, price), rng.randint(1, kilos)))
    return calls


rng = random.Random(31)
E9 = 10**9
tests = [
    case("s1", False, [("cod", 1, 0, 500, 10), ("cod", 2, 30, 800, 5), ("cod", 2, 31, 800, 5), ("cod", 40, 60), ("cod", 40, 40), ("hake", 1, 50, 300, 2), ("hake", 50, 10), ("sole", 60, 100)],
         "The repeated number 2 is ignored, so 15 kilos of cod cost 9000 cents. With a window of 40 seconds only the sale at time 30 counts. No sole was sold."),
    case("s2", False, [("eel", 5, 10, 100, 1), ("eel", 4, 11, 900, 1), ("eel", 8, 12, 200, 1), ("eel", 7, 13, 900, 1), ("eel", 13, 50)],
         "Number 4 comes after 5, and number 7 after 8, so both are ignored although they were never seen before. The average of 100 and 200 cents for a kilo each is 150."),
    case("s3", False, [("crab", 1, 0, 10, 1), ("crab", 2, 5, 20, 2), ("crab", 3, 9, 21, 1), ("crab", 9, 1), ("crab", 9, 5), ("crab", 9, 10), ("crab", 20, 5)],
         "21 / 1 = 21, then 61 / 3 = 20.33, then 71 / 4 = 17.75, each rounded down. In the last five seconds before time 20 nothing was sold."),
    case("h-no-sales", True, [("cod", 0, 1), ("cod", 0, E9), ("cod", E9, E9)]),
    case("h-short-then-long", True, [("cod", i + 1, 10 * i, 100 * (i + 1), i + 1) for i in range(8)] + [("cod", 70, w) for w in (1, 10, 11, 35, 70, 71, 500, 20)]),
    case("h-same-time", True, [("ling", 1, 5, 10, 3), ("ling", 2, 7, 20, 1), ("ling", 3, 7, 50, 2), ("ling", 4, 7, 90, 4), ("ling", 7, 1), ("ling", 8, 1), ("ling", 8, 2), ("ling", 5, 8, 7, 9), ("ling", 8, 1), ("ling", 8, 2), ("ling", 8, 3), ("ling", 8, 4)]),
    case("h-ignored-does-not-lower", True, [("cod", 9, 1, 100, 1), ("cod", 3, 2, 500, 1), ("cod", 5, 3, 700, 1), ("cod", 9, 4, 900, 1), ("cod", 10, 5, 300, 1), ("cod", 5, 5)]),
    case("h-numbers-per-fish", True, [("cod", E9, 1, 100, 1), ("hake", 1, 1, 200, 1), ("sole", 2, 2, 300, 1), ("hake", 2, 2, 400, 3), ("cod", E9, 3, 1, 1), ("cod", 3, 3), ("hake", 3, 3), ("sole", 3, 3)]),
    case("h-big-money", True, [("tuna", i + 1, E9 - 300 + i, 10**6 - i % 3, 10**4 - i % 2) for i in range(300)] + [("tuna", E9, w) for w in (1, 2, 100, 300, 301, E9)]),
    case("h-time-zero", True, [("cod", 1, 0, 77, 1), ("cod", 0, 1), ("cod", E9 - 1, E9), ("cod", E9, E9)]),
]
KINDS = ["cod", "hake", "sole", "crab", "ling", "eel"]
for i, a in enumerate([(40, KINDS[:1], 3, 0.5, 0.3, 30, 20, 5), (200, KINDS[:3], 4, 0.4, 0.3, 200, 1000, 50), (400, KINDS, 2, 0.5, 0.1, 500, 10**6, 10**4), (400, KINDS[:2], 1, 0.6, 0.5, 40, 50, 9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 1600, ["cod"], 50, 0.5, 0.05, 50000, 10**6, 10**4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
