"""Regenerates tests.json deterministically from the Python reference solution run through
harness.py, cross-checked against the positions of all readers in a fully known feed."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
env = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), env)


def brute(values, times, n, calls):
    feed = values * times
    at, asked_end, out = [0] * n, 0, []
    for method, args in calls:
        if method == "pulls":
            out.append(max(at) + asked_end)
        elif method == "held":
            out.append(max(at) - min(at))
        else:
            r, count = args[0], args[1] if method == "readMany" else 1
            got = feed[at[r]:at[r] + count]
            at[r] += len(got)
            if len(got) < count: asked_end = 1
            out.append(sum(got) if method == "readMany" else got[0] if got else -1)
    return out


def case(id, hidden, values, times, n, calls, explanation=None):
    assert len(calls) <= 2000 and sum(a[1] if m == "readMany" else m == "read" for m, a in calls) <= 2 * 10**5, id
    o = env["FanOutCheck"](list(values), times, n)
    got = [getattr(o, m)(*a) for m, a in calls]
    assert got == brute(values, times, n, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [values, times, n], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


P, H = ("pulls", []), ("held", [])
def R(r): return ("read", [r])
def M(r, k): return ("readMany", [r, k])


def rand(rng, size, times, n, ops, most):
    calls = []
    for _ in range(ops):
        x = rng.random()
        if x < 0.45: calls.append(R(rng.randrange(n)))
        elif x < 0.7: calls.append(M(rng.randrange(n), rng.randint(1, most)))
        else: calls.append(P if x < 0.82 else H)
    return [rng.randint(0, 99) for _ in range(size)], times, n, calls + [P, H]


rng = random.Random(362)
tests = [
    case("s1", False, [5, 8], 1, 2, [P, R(0), R(0), H, R(1), P, H, R(0), R(1), R(1), P],
         "Reader 1 gets both values without asking the feed. Reader 0 asks a third time and learns that the feed is finished, so reader 1 need not ask."),
    case("s2", False, [4, 0, 6], 1000, 3, [M(0, 5), P, H, M(1, 2), M(2, 1), H, R(2), H, P],
         "Reader 0 reads 4, 0, 6, 4, 0. Only the first value has been read by all when 4 are held; after reader 2 reads the second one, 3 are left."),
    case("s3", False, [9], 1, 1, [R(0), H, R(0), R(0), P], "With one reader nothing is held after a read. The end is asked for once, although it is reported twice."),
    case("h-empty", True, [], 5, 3, [P, R(2), R(0), M(1, 4), R(2), P, H]),
    case("h-zeros", True, [0, 0, 0], 2, 2, [R(1), R(1), H, M(1, 10), P, H, M(0, 3), H, R(0), R(0), R(0), R(0), P, H]),
    case("h-end-by-many", True, [1, 2, 3], 1, 2, [M(0, 3), P, M(0, 1), P, M(1, 9), P, H]),
    case("h-never-read", True, [7, 8], 1, 4, [P, H]),
    case("h-lockstep", True, [3, 1, 2], 4, 3, [c for _ in range(13) for c in (R(0), H, R(1), H, R(2), H, P)]),
    case("h-overtake", True, [i * i for i in range(20)], 2, 2, [c for i in range(12) for c in (M(i % 2, 6), H, P)]),
]
for i, a in enumerate([(4, 2, 2, 30, 3), (7, 3, 3, 80, 4), (30, 2, 5, 150, 8), (50, 20, 8, 400, 30), (10, 1000, 20, 500, 300)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
big = [rng.randint(0, 10**6) for _ in range(1000)]
tests += [
    case("h-many-readers", True, big[:500], 1000, 1000, [M(0, 90000), H] + [M(r, 90) for r in range(1, 1000)] + [H, P] + [R(r) for r in range(0, 900, 3)] + [H]),
    case("h-one-behind", True, big, 90, 2, [M(0, 90000), P, H, R(1), H, M(1, 89998), H, R(1), R(1), R(0), P, H]),
    case("h-left-unread", True, big, 1000, 3, [M(2, 150000), P, H, M(1, 40000), H]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
