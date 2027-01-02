"""Writes tests.json for lock-that-rarely-calls. The expected values follow from the statement alone.
Run: python3 gen_tests.py"""
import json
import os


def expected(method, args):
    n = args[0]
    if method == "alone":
        assert 1 <= n <= 100000
        return [n // 2, 0]
    assert 1 <= n <= 15
    if method == "sleepers":
        return [n, 1, n]
    if method == "wokenForNothing":
        return [0, n, n]
    if method == "refusedBetween":
        return [0, n]
    if method == "quietAgain":
        return 0
    assert method == "addTogether" and n * args[1] <= 20000
    return n * args[1]


def case(cid, calls, explanation=None):
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [],
        "calls": [{"method": m, "args": a} for m, *a in calls],
        "expected": [expected(m, a) for m, *a in calls],
    }
    if explanation:
        t["explanation"] = explanation
    return t


tests = [
    case("s1-alone", [("alone", 10)],
         "Nobody else wants the lock, so all five calls of tryLock succeed, and the futex is never called."),
    case("s2-sleepers", [("sleepers", 3)],
         "All three fall asleep. After one unlock one of them has the lock and keeps it. When it gives it back, the others get it one after the other."),
    case("s3-together", [("addTogether", 4, 100)],
         "Four threads add one 100 times each, and no addition is lost."),
    case("alone-for-long", [("alone", 100000)]),
    case("one-sleeper", [("sleepers", 1), ("wokenForNothing", 1), ("refusedBetween", 1)]),
    case("many-sleepers", [("sleepers", 15)]),
    case("two-sleepers", [("sleepers", 2), ("sleepers", 2)]),
    case("woken-for-nothing", [("wokenForNothing", 4)]),
    case("many-woken-for-nothing", [("wokenForNothing", 15)]),
    case("refused-between", [("refusedBetween", 3)]),
    case("many-refused-between", [("refusedBetween", 12)]),
    case("quiet-again", [("quietAgain", 4, 100), ("quietAgain", 15, 100)]),
    case("add-two", [("addTogether", 2, 5000)]),
    case("add-many", [("addTogether", 15, 400)]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
