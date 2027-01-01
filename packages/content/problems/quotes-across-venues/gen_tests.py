"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up every earlier change for each query."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    log, out = [], []
    for name, args in calls:
        if name == "add":
            log.append(args); out.append(None)
            continue
        answer = []
        for side, pick in (("bid", max), ("ask", min)):
            sums = {}
            for v, s, p, q in log:
                if s == side and (name == "bestOverall" or v == args[0]): sums[v, p] = sums.get((v, p), 0) + q
            assert all(q >= 0 for q in sums.values())
            live = {k: q for k, q in sums.items() if q}
            if not live: answer += [0, -1]; continue
            best = pick(p for _, p in live)
            answer += [best, min(v for v, p in live if p == best) if name == "bestOverall" else live[args[0], best]]
        out.append(answer)
    return out


def case(id, hidden, venues, calls, explanation=None):
    calls = [(name, list(args)) for name, *args in calls]
    o = mod.QuoteBoard(venues)
    got = [getattr(o, name)(*args) for name, args in calls]
    if len(calls) <= 700: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [venues], "calls": [{"method": n, "args": a} for n, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, venues, low, high, most, drain, ask=0.4):
    """drain: how often an add takes away from a good price instead."""
    live, calls = {}, []
    for _ in range(n):
        if rng.random() < ask:
            calls.append(("bestOverall",) if rng.random() < 0.6 else ("bestAt", rng.randrange(venues)))
        elif live and rng.random() < drain:
            side = rng.choice([k[1] for k in rng.sample(sorted(live), 1)])
            keys = sorted((k for k in live if k[1] == side), key=lambda k: (-k[2] if side == "bid" else k[2], k[0]))
            k = keys[rng.randrange(min(3, len(keys)))]
            q = live[k] if rng.random() < 0.7 else rng.randint(1, live[k])
            live[k] -= q
            if not live[k]: del live[k]
            calls.append(("add", *k, -q))
        else:
            k = (rng.randrange(venues), rng.choice(["bid", "ask"]), rng.randint(low, high))
            q = rng.randint(1, most)
            live[k] = live.get(k, 0) + q
            calls.append(("add", *k, q))
    return calls


rng = random.Random(226)
for _ in range(200):  # not written out
    case("check", True, 3, rand(rng, 60, 3, 1, 6, 3, rng.random()))

tests = [
    case("s1", False, 3, [("add", 0, "bid", 50, 10), ("add", 0, "bid", 52, 4), ("add", 2, "bid", 52, 9), ("add", 1, "ask", 55, 7), ("bestAt", 0),
                          ("bestOverall",), ("add", 0, "bid", 52, -4), ("bestAt", 0), ("bestOverall",)],
         "Once venue 0 has nothing left at 52, its own best bid is 50, and the best bid overall is the 52 at venue 2."),
    case("s2", False, 2, [("bestOverall",), ("add", 1, "ask", 20, 5), ("add", 1, "ask", 20, 3), ("bestAt", 1), ("add", 1, "ask", 20, -6), ("bestAt", 1), ("bestAt", 0)],
         "At venue 1 the quantity at 20 is first 5 + 3 and then 2. Venue 0 never has anything."),
    case("s3", False, 2, [("add", 0, "bid", 31, 2), ("add", 1, "ask", 30, 2), ("bestOverall",), ("add", 1, "ask", 30, -2), ("bestOverall",), ("add", 1, "ask", 30, 1), ("bestOverall",)],
         "The bid of 31 is above the ask of 30, but nothing is traded. The ask goes away when its quantity is zero and is back after the last add."),
    case("h-one-venue", True, 1, [("bestAt", 0), ("add", 0, "ask", 10**9, 10**6), ("add", 0, "bid", 1, 1), ("bestAt", 0), ("bestOverall",), ("add", 0, "bid", 1, -1), ("bestOverall",)]),
    case("h-back-again", True, 2, [c for _ in range(4) for c in [("add", 1, "bid", 9, 5), ("add", 0, "bid", 8, 1), ("add", 1, "bid", 9, -5), ("bestOverall",), ("add", 1, "bid", 9, 2), ("bestOverall",), ("bestAt", 1), ("add", 1, "bid", 9, -2), ("bestAt", 1)]]),
    case("h-ties", True, 5, [("add", v, s, 7, v + 1) for v in (3, 1, 4, 0, 2) for s in ("ask", "bid")]
         + [c for v in range(5) for c in [("bestOverall",), ("add", v, "ask", 7, -v - 1), ("add", v, "bid", 7, -v - 1), ("bestAt", v)]] + [("bestOverall",)]),
    case("h-same-price-both-sides", True, 2, [("add", 0, "bid", 5, 3), ("add", 0, "ask", 5, 4), ("bestAt", 0), ("add", 0, "bid", 5, -3), ("bestAt", 0), ("bestOverall",)]),
    case("h-total", True, 1, [("add", 0, "bid", 3, 10**6)] * 60 + [("bestAt", 0)] + [("add", 0, "bid", 3, -10**6)] * 59 + [("bestAt", 0), ("bestOverall",)]),
]
for i, a in enumerate([(60, 2, 1, 5, 3, 0.5), (200, 4, 1, 10, 5, 0.6), (400, 10, 90, 110, 50, 0.45), (600, 50, 10**8, 10**9, 10**6, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, a[1], rand(rng, a[0], *a[1:])))

build = [("add", v % 7, "ask", 1000 + v * 3, 1) for v in rng.sample(range(550), 550)]
take = [c for v in range(550) for c in [("add", v % 7, "ask", 1000 + v * 3, -1), ("bestOverall",)]]
tests.append(case("h-large-used-up", True, 7, build + take))
tests.append(case("h-large-venues", True, 1000, rand(rng, 900, 1000, 1, 10**9, 10**6, 0.2)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
