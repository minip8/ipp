"""Writes tests.json for slowest-listener-sets-the-pace. The expected values come from a model that keeps one
plain list of unread items for each listener. Run: python3 gen_tests.py"""
import json
import os
import random


def case(cid, capacity, readers, calls, explanation=None):
    assert 1 <= capacity <= 1000 and 1 <= readers <= 15
    unread = [[] for _ in range(readers)]
    gone = set()
    expected = []
    items = 0
    for m, a in calls:
        out = None
        if m == "publish":
            out = all(len(u) < capacity for u in unread)
            items += 1
            if out:
                for r in range(readers):
                    if r not in gone:
                        unread[r].append(a[0])
        elif m == "read":
            out = unread[a[0]].pop(0) if unread[a[0]] else -1
        elif m == "waiting":
            out = len(unread[a[0]])
        elif m == "leave":
            gone.add(a[0])
            unread[a[0]] = []
        else:
            count, leave_after = a
            assert -1 <= leave_after <= count
            items += count
            out = [count] * readers
            if leave_after >= 0:
                out[0] = leave_after
        expected.append(out)
    assert items <= 10000
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [capacity, readers],
        "calls": [{"method": m, "args": a} for m, a in calls],
        "expected": expected,
    }
    if explanation:
        t["explanation"] = explanation
    return t


def P(v):
    return ("publish", [v])


def R(r):
    return ("read", [r])


def W(r):
    return ("waiting", [r])


def L(r):
    return ("leave", [r])


def T(items, leave_after=-1):
    return ("transfer", [items, leave_after])


def mixed(seed, n, readers, leave_chance):
    rng = random.Random(seed)
    out = []
    for i in range(n):
        x = rng.random()
        r = rng.randrange(readers)
        if x < 0.3:
            out.append(P(i))
        elif x < 0.85:
            out.append(R(r))
        elif x < 1 - leave_chance:
            out.append(W(r))
        else:
            out.append(L(r))
    return out


tests = [
    case("s1-one-thread", 2, 2, [P(5), P(6), R(0), P(7), R(1), P(7), W(0), L(1), R(0), P(8), R(1)],
         "The first 7 is refused, because listener 1 still has two items to read. When listener 1 has left, only listener 0 counts."),
    case("s2-transfer", 4, 3, [T(200)],
         "Each of the three listeners gets all 200 items, each at its place."),
    case("s3-leaver", 2, 3, [T(100, 10)],
         "Listener 0 leaves after 10 items. The other two still get all 100."),
    case("exact-capacity", 3, 1, [W(0), R(0), P(1), P(2), P(3), P(4), W(0), R(0), P(5), P(6), R(0), R(0), R(0), R(0), W(0)]),
    case("one-place", 1, 2, [P(1), P(2), R(0), P(3), R(0), R(1), P(4), R(1), P(5), R(0), R(1), R(1), P(6)]),
    case("slowest-changes", 2, 3, [P(1), P(2), R(0), R(1), R(0), R(1), P(3), R(2), P(3), R(2), P(4), W(0), W(1), W(2), R(2), R(2), P(5), R(0), P(5), R(1), P(5), W(0), W(1), W(2)]),
    case("all-leave", 2, 2, [P(1), P(2), L(0), P(3), L(1), *(P(i) for i in range(10)), R(0), W(1), L(1), P(3)]),
    case("leave-at-once", 1, 2, [L(0), P(1), P(2), R(1), P(2), R(1), R(0), W(0)]),
    case("random", 5, 4, mixed(1, 900, 4, 0.0)),
    case("random-leavers", 7, 15, mixed(2, 900, 15, 0.01)),
    case("one-place-two-threads", 1, 1, [T(2000)]),
    case("one-place-many", 1, 12, [T(300), T(300, 0)]),
    case("small-many", 3, 15, [T(800)]),
    case("leavers", 2, 8, [T(400, 7), T(400, 399), T(400, 1)]),
    case("large", 1000, 8, [T(6000), T(3000, 1500)]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
