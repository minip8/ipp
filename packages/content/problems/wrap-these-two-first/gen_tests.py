"""Writes tests.json for wrap-these-two-first. The expected values follow from the statement: every order is looked up
once, all places are used, and the answer is the start of a full sort. Run: python3 gen_tests.py"""
import json
import os
import random

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(6)


def expected(method, orders, minutes, at_once, slow=None):
    left, answer = list(zip(orders, minutes)), []
    for _ in range(min(2, len(orders))):  # takes the best one out, twice
        best = left[0]
        for o in left:
            if o[1] >= 0 and (best[1] < 0 or o[1] < best[1]):
                best = o
        left.remove(best)
        answer.append(best[0])
    if method == "firstTwo":
        return [answer, [len(orders), min(at_once, len(orders))]]
    return [answer, [len(orders) - 1]]


def case(cid, calls, explanation=None):
    want = []
    for method, *args in calls:
        orders, minutes, at_once = args[:3]
        assert len(orders) == len(minutes) == len(set(orders)) <= 1000 and all(1 <= o <= 10**9 for o in orders)
        assert all(-1 <= m <= 10**6 for m in minutes) and 1 <= at_once <= 8
        assert method == "firstTwo" or (at_once >= 2 and 0 <= args[3] < len(orders))
        want.append(expected(method, *args))
        got = getattr(judged["BouquetCheck"](), method)(*args)
        assert got == want[-1], (cid, got, want[-1])
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": m, "args": a} for m, *a in calls], "expected": want}
    if explanation:
        t["explanation"] = explanation
    return t


def some(n, high, failed=0.1):
    return rng.sample(range(1, 10**9), n), [-1 if rng.random() < failed else rng.randint(0, high) for _ in range(n)]


F, S = "firstTwo", "withSlowLookup"
for _ in range(60):  # the small cases are only checked, not written
    n = rng.randint(0, 6)
    case("check", [(F, *some(n, 3, 0.4), rng.randint(1, 4))])

rising = list(range(1, 41))
tests = [
    case("s1-tie", [(F, [31, 8, 54, 12], [9, -1, 4, 9], 2)],
         "The courier for 54 arrives first. 31 and 12 are tied, and 31 is earlier in the list. The lookup for 8 failed, so it comes last. All 4 orders are looked up, 2 at a time."),
    case("s2-failed", [(F, [5, 6, 7], [-1, -1, 3], 3)],
         "Only the lookup for 7 works, so it comes first. 5 and 6 both failed, and 5 is earlier in the list."),
    case("s3-slow", [(S, [20, 10, 40, 30, 50], [7, 3, 8, 2, 6], 2, 1)],
         "The lookup for 10 is slow. The other 4 lookups end before it, one after the other in the second place."),
    case("few-orders", [(F, [], [], 3), (F, [9], [4], 3), (F, [9], [-1], 1), (F, [9, 2], [5, 4], 8)]),
    case("all-failed", [(F, [4, 3, 2, 1], [-1] * 4, 2)]),
    case("all-equal", [(F, rising[::-1], [5] * 40, 8), (F, rising, [0] * 40, 3)]),
    case("one-at-a-time", [(F, *some(12, 30), 1)]),
    case("first-two-at-the-end", [(F, rising, rising[::-1], 4)]),
    case("as-many-places-as-orders", [(F, *some(8, 5), 8), (F, *some(5, 5), 8)]),
    case("zero-and-most", [(F, [1, 2, 3], [10**6, -1, 0], 2)]),
    case("slow-is-first", [(S, *some(30, 99), 2, 0), (S, *some(40, 99), 8, 0)]),
    case("slow-in-the-middle", [(S, *some(60, 99), 3, 30), (S, *some(60, 99), 4, 1)]),
    case("slow-is-last", [(S, *some(20, 99), 2, 19)]),
    case("slow-fails", [(S, [1, 2, 3, 4], [-1, 9, -1, 9], 2, 0)]),
    case("many-ties", [(F, *some(200, 4), 5)]),
    case("large", [(F, *some(1000, 10**6), 8)]),
    case("large-slow", [(S, *some(500, 10**6), 2, 3)]),
]
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
