"""Writes tests.json for lock-from-a-semaphore. The expected values follow from the statement alone.
Run: python3 gen_tests.py"""
import json
import os


def expected(method, args):
    if method in ("addTogether", "handOver"):
        assert args[0] <= 16
        return args[0] * args[1]
    if method == "lockAgain":
        assert 1 <= args[0] <= 1000
        return [0, 1]
    if method == "unlockByStranger":
        return [0, 0, 3]
    if method == "unlockWithoutLock":
        assert 1 <= args[1] <= 16
        return [0, 1]
    return False  # spinsWhileWaiting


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


tests = [
    case("s1-add", [("addTogether", [2, 100])],
         "Two threads add one 100 times each. They are never inside together, so no addition is lost."),
    case("s2-again", [("lockAgain", [3])],
         "The thread has locked three times. After two unlocks it still holds the lock and the other thread waits. After the third the other one gets in."),
    case("s3-stranger", [("unlockByStranger", [])],
         "The stranger's unlock returns false (0) and changes nothing, so none of the three others gets in until the holder leaves. Then all three do."),
    case("free-unlock", [("unlockWithoutLock", [1, 2])]),
    case("free-unlock-many", [("unlockWithoutLock", [5, 8])]),
    case("sleeps", [("spinsWhileWaiting", [])]),
    case("once", [("lockAgain", [1]), ("addTogether", [1, 1000])]),
    case("deep", [("lockAgain", [1000])]),
    case("sixteen", [("addTogether", [16, 400])]),
    case("twice-two", [("handOver", [2, 1500])]),
    case("twice-many", [("handOver", [12, 300])]),
    case("crowded", [("addTogether", [4, 2000]), ("addTogether", [8, 1000])]),
    case("mixed", [("unlockByStranger", []), ("handOver", [5, 200]), ("unlockWithoutLock", [2, 5])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
