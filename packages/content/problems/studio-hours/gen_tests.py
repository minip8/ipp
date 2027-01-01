"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an account that takes one minute at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    held, out = {}, []  # id -> [minutes left, first, last]
    for method, a in calls:
        if method == "grant": held[a[0]] = a[1:]; out.append(None); continue
        usable = lambda: [i for i, (m, f, l) in held.items() if m > 0 and a[0] in range(f, l + 1)]
        total = sum(held[i][0] for i in usable())
        if method == "balance": out.append(total); continue
        out.append(total >= a[1])
        for _ in range(a[1] if total >= a[1] else 0):
            held[min(usable(), key=lambda i: (held[i][2], i))][0] -= 1
    return out


def case(id, hidden, calls, explanation=None, check=True):
    o = mod.StudioAccount()
    got = [getattr(o, m)(*a) for m, a in calls]
    if check: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, days, longest, most, ask, weights=(2, 3, 3)):
    ids, calls = rng.sample(range(1, 5 * n), n), []
    for i in range(n):
        m = rng.choices(["grant", "spend", "balance"], weights)[0]
        day = rng.randint(0, days)
        if m == "grant": calls.append((m, [ids[i], rng.randint(1, most), day, min(days, day + rng.randint(0, longest))]))
        elif m == "spend": calls.append((m, [day, rng.randint(1, ask)]))
        else: calls.append((m, [day]))
    return calls


G, S, B = "grant", "spend", "balance"
rng = random.Random(25)
tests = [
    case("s1", False, [(G, [1, 60, 1, 10]), (G, [2, 90, 5, 20]), (B, [5]), (S, [7, 80]), (B, [20]), (B, [3]), (S, [12, 71]), (S, [12, 70])],
         "The booking on day 7 empties pass 1 and takes 20 from pass 2, which then has 70 left. Asking for 71 fails and leaves those 70 in place."),
    case("s2", False, [(G, [9, 30, 0, 8]), (G, [4, 30, 6, 8]), (S, [7, 40]), (B, [2]), (B, [8]), (B, [9])],
         "Both passes end on day 8, so pass 4 is emptied first and pass 9 gives 10. Day 2 is covered by pass 9 only, and nothing is valid on day 9."),
    case("s3", False, [(G, [1, 50, 10, 20]), (S, [20, 30]), (S, [9, 1]), (G, [2, 15, 0, 12]), (S, [10, 25]), (B, [5]), (B, [15])],
         "The booking for day 20 was paid first and keeps its 30 minutes. On day 10, pass 2 gives 15 and pass 1 gives 10 of the 20 it has left."),
    case("h-no-passes", True, [(B, [0]), (S, [0, 1]), (B, [10**9])]),
    case("h-one-day", True, [(G, [5, 7, 3, 3]), (B, [2]), (B, [3]), (B, [4]), (S, [4, 1]), (S, [2, 1]), (S, [3, 7]), (S, [3, 1]), (B, [3])]),
    case("h-fail-takes-nothing", True, [(G, [1, 5, 0, 3]), (G, [2, 5, 0, 4]), (G, [3, 5, 0, 5]), (S, [1, 16]), (B, [3]), (B, [4]), (B, [5]), (S, [1, 15]), (B, [1])]),
    case("h-back-in-time", True, [(G, [1, 10, 0, 5]), (G, [2, 10, 50, 60]), (B, [55]), (S, [55, 4]), (B, [5]), (S, [5, 10]), (B, [5]), (B, [50]), (S, [0, 1])]),
    case("h-not-started-ends-first", True, [(G, [1, 10, 8, 9]), (G, [2, 10, 0, 20]), (S, [5, 6]), (B, [8]), (S, [8, 12]), (B, [20])]),
    case("h-late-grant", True, [(S, [5, 10]), (G, [7, 10, 0, 9]), (S, [5, 4]), (G, [8, 10, 0, 6]), (S, [5, 4]), (B, [9]), (B, [6])]),
    case("h-ties-by-id", True, [(G, [30, 4, 0, 9]), (G, [200, 4, 2, 9]), (G, [4, 4, 4, 9]), (S, [5, 5]), (B, [0]), (B, [3]), (B, [9]), (S, [4, 4]), (B, [1]), (B, [3])]),
    case("h-large-sums", True, [(G, [i, 10**9, 0, 10**9]) for i in range(1, 11)] + [(B, [10**9]), (S, [0, 10**10 + 1]), (S, [0, 9 * 10**9 + 1]), (B, [5]), (S, [5, 10**9 - 1]), (B, [5])], check=False),
]
for i, a in enumerate([(40, 12, 6, 10, 15), (150, 30, 20, 12, 25), (250, 40, 10, 30, 40), (250, 1000, 600, 20, 60), (250, 6, 3, 20, 30)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
for _ in range(300): case("check", True, rand(rng, 30, 10, 6, 6, 10))
large = [(G, [i, rng.randint(1, 10**9), rng.randint(0, 10**8), rng.randint(9 * 10**8, 10**9)]) for i in rng.sample(range(1, 10**9), 900)]
large += [(S, [rng.randint(10**8, 9 * 10**8), rng.randint(1, 9 * 10**8)]) if rng.random() < 0.5 else (B, [rng.randint(0, 10**9)]) for _ in range(1200)]
tests.append(case("h-large", True, large, check=False))
tests.append(case("h-large-mixed", True, rand(rng, 700, 10**9, 4 * 10**8, 10**9, 4 * 10**9), check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
