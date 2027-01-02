"""Writes tests.json for blocking-queue. The expected values follow from the statement alone: how many puts
fit, and that a transfer loses, repeats and reorders nothing. Run: python3 gen_tests.py"""
import json
import os


def expected(capacity, method, args):
    if method == "roundTrip":
        assert len(args[0]) <= capacity
        return args[0]
    if method == "putsWithoutTake":
        fit = min(args[0], capacity)
        return [fit, fit]
    if method == "takesWithoutPut":
        assert args[0] <= 15
        return [0, args[0]]
    if method == "transfer":
        producers, consumers, each = args
        assert producers + consumers <= 16 and producers * each <= 5000
        return [producers * each, 0, 0]
    return False  # spinsWhileFull, spinsWhileEmpty


def case(cid, capacity, calls, explanation=None):
    assert 1 <= capacity <= 100
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [capacity],
        "calls": [{"method": m, "args": a} for m, a in calls],
        "expected": [expected(capacity, m, a) for m, a in calls],
    }
    if explanation:
        t["explanation"] = explanation
    return t


T, PUT, TAKE = "transfer", "putsWithoutTake", "takesWithoutPut"
tests = [
    case("s1-order", 3, [("roundTrip", [[7, 2, 9]]), (PUT, [5])],
         "Items come out in the order in which they went in. Then a thread puts 5 items: three fit, and the fourth call waits until somebody takes, so 3 calls have returned and the size is 3."),
    case("s2-waiting-takers", 2, [(TAKE, [2])],
         "Both threads find the queue empty and wait, so nobody has an item at first. After two items were put, both have one."),
    case("s3-transfer", 2, [(T, [2, 2, 100])],
         "Two producers put 100 items each. All 200 arrive, none of them twice, and each consumer sees the items of one producer in order."),
    case("one-place", 1, [(PUT, [1]), (PUT, [4]), (TAKE, [1]), ("roundTrip", [[5]])]),
    case("sleeps-when-full", 4, [("spinsWhileFull", []), ("roundTrip", [[1, 2, 3, 4]])]),
    case("sleeps-when-empty", 4, [("spinsWhileEmpty", []), (PUT, [3])]),
    case("many-takers", 10, [(TAKE, [10]), (TAKE, [15]), (PUT, [10])]),
    case("many-takers-one-place", 1, [(TAKE, [12]), (TAKE, [12])]),
    case("one-to-one", 1, [(T, [1, 1, 800])]),
    case("many-to-many-one-place", 1, [(T, [8, 8, 120])]),
    case("many-to-one", 5, [(T, [12, 1, 100])]),
    case("one-to-many", 5, [(T, [1, 12, 1200])]),
    case("large", 100, [(T, [8, 8, 250]), (PUT, [150]), (T, [3, 5, 400])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
