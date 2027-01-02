"""Writes tests.json for speak-in-turn. The expected values follow from the statement alone.
Run: python3 gen_tests.py"""
import json
import os


def expected(method, args):
    n = args[0]
    assert 1 <= n <= 16
    if method == "returned":
        return n
    if method == "spinsWhileWaiting":
        return False
    assert 0 <= args[1] <= 1000 and (len(args) < 3 or 0 <= args[2] < n)
    return [[k, k % n] for k in range(args[1] + 1)]


def case(cid, calls, explanation=None):
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [],
        "calls": [{"method": m, "args": a} for m, a in calls],
        "expected": [expected(m, a) for m, a in calls],
    }
    if explanation:
        t["explanation"] = explanation
    return t


LATE = "countWithLateThread"
tests = [
    case("s1-two", [("count", [2, 4])],
         "Thread 0 says the even numbers and thread 1 the odd ones, each only after the number before it."),
    case("s2-late", [(LATE, [3, 6, 0])],
         "Threads 1 and 2 start first, but 0 is thread 0's number. Nothing is said until thread 0 has started."),
    case("s3-return", [("returned", [5, 2])],
         "Only threads 0, 1 and 2 have a number to say. All five calls of run return."),
    case("one-thread", [("count", [1, 20]), ("returned", [1, 0])]),
    case("only-zero", [("count", [2, 0]), ("count", [16, 0]), (LATE, [4, 0, 0])]),
    case("sleeps-two", [("spinsWhileWaiting", [2])]),
    case("sleeps-many", [("spinsWhileWaiting", [16])]),
    case("two-long", [("count", [2, 700])]),
    case("sixteen", [("count", [16, 200]), ("returned", [16, 200])]),
    case("three-long", [("count", [3, 800])]),
    case("last-thread-late", [(LATE, [8, 100, 7]), (LATE, [5, 3, 4])]),
    case("ends-anywhere", [("returned", [7, k]) for k in range(6, 15)]),
    case("long", [("returned", [4, 1000])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
