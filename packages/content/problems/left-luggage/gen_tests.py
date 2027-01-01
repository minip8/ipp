"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that works out from the list of all stays which lockers are taken."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(sizes, hold, calls):
    stays, out = [], []  # a stay is [locker, start, end]; its ticket is its position + 1
    for method, time, x in calls:
        if method == "store":
            taken = {l for l, start, end in stays if start <= time < end}
            fits = [(s, l) for l, s in enumerate(sizes) if s >= x and l not in taken]
            if fits: stays.append([min(fits)[1], time, time + hold]); out.append([stays[-1][0], len(stays)])
            else: out.append([])
        elif x <= len(stays) and time < stays[x - 1][2]:
            stays[x - 1][2] = time; out.append(stays[x - 1][0])
        else: out.append(-1)
    return out


def case(id, hidden, sizes, hold, calls, explanation=None):
    o = mod.LuggageLockers(list(sizes), hold)
    got = [getattr(o, m)(t, x) for m, t, x in calls]
    if len(calls) * len(sizes) <= 2 * 10**6: assert got == brute(sizes, hold, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [sizes, hold], "calls": [{"method": m, "args": [t, x]} for m, t, x in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


S = lambda time, size: ("store", time, size)
C = lambda time, ticket: ("collect", time, ticket)

def rand(rng, n, lockers, top, hold, gap, stores=0.55):
    """Mostly recent tickets, so that many of them still work; some used, expired or never issued."""
    sizes = [rng.randint(1, top) for _ in range(lockers)]
    time, asked, calls = 0, 0, []
    for _ in range(n):
        time += rng.randint(0, gap)
        if rng.random() < stores: calls.append(S(time, rng.randint(1, min(10, top + (rng.random() < 0.05))))); asked += 1
        else: calls.append(C(time, max(1, asked + 1 - rng.randint(0, lockers + 2))))
    return sizes, hold, calls


rng = random.Random(77)
for _ in range(4000):  # small cases, checked but not kept
    case("small", True, *rand(rng, rng.randint(1, 10), rng.randint(1, 4), 3, rng.randint(1, 6), 2, 0.6))

tests = [
    case("s1", False, [3, 1, 3], 60, [S(0, 2), S(5, 1), S(10, 1), S(12, 1), C(20, 2), C(21, 2), S(60, 3), C(60, 1), C(69, 3)],
         "The bag of time 10 needs only size 1 but gets a locker of size 3, because locker 1 is taken. At time 60 ticket 1 no longer works and its locker is used again at once."),
    case("s2", False, [2, 2, 5], 100, [S(1, 6), S(1, 2), S(2, 2), C(3, 1), C(4, 2), S(5, 1), S(6, 1), C(7, 9)],
         "No locker takes size 6, and that bag gets no ticket, so the next ticket is number 1. At time 5 lockers 0 and 1 are both free and the lower number is used. Ticket 9 was never issued."),
    case("s3", False, [4], 10, [S(0, 4), C(5, 1), S(8, 1), S(10, 1), C(17, 2), S(17, 3), S(27, 4), C(37, 4)],
         "Ticket 1 would have expired at time 10, but it was used at time 5, so at time 10 the locker still holds the bag of ticket 2. Ticket 3 expires at time 27 and ticket 4 at time 37, each at the time of the call."),
    case("h-nothing-fits", True, [1, 2, 3], 5, [S(0, 4), S(0, 10), C(0, 1), S(0, 3), C(1, 1)]),
    case("h-climb", True, [10, 9, 7, 7, 3, 1], 1000, [S(1, 1)] * 7 + [C(2, 3), C(2, 5), S(2, 1), S(2, 4), S(2, 1)]),
    case("h-lowest-number", True, [2] * 6, 1000, [S(0, 1)] * 6 + [C(1, 5), C(2, 2), C(3, 4), C(4, 1)] + [S(5, 2)] * 5),
    case("h-expire-together", True, [1, 1, 2, 2, 3], 7, [S(3, 1)] * 5 + [C(9, 2), S(9, 1), S(9, 1), C(10, 1), S(10, 3), S(10, 1), C(16, 6), C(16, 7), C(16, 8)]),
    case("h-hold-one", True, [1, 1], 1, [S(0, 1), C(0, 1), S(0, 1), S(0, 1), S(0, 1), S(1, 1), C(1, 2), C(1, 4), C(2, 4)]),
    case("h-far-times", True, [5, 5], 10**9, [S(0, 5), S(1, 5), S(10**9 - 1, 5), C(10**9 - 1, 10**9), S(10**9, 5), C(10**9, 1), C(10**9, 2), C(10**9, 3)]),
]
for i, a in enumerate([(40, 3, 3, 12, 3), (120, 6, 4, 25, 3), (300, 12, 10, 60, 4), (600, 30, 10, 90, 2), (600, 8, 10, 15, 3, .8)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2500, 800, 10, 1500, 2)))
# A scan over the wall for every bag is slow here.
tests.append(case("h-large-wall", True, [10 - i % 10 for i in range(25000)], 900, [S(i // 2, 1 + i % 4) if i % 3 else C(i // 2, 1 + i // 3) for i in range(2500)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
