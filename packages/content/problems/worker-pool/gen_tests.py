"""Writes tests.json for worker-pool. The expected values follow from the statement alone: every job submitted
before shutdown runs once, on at most `workers` threads. Run: python3 gen_tests.py"""
import json
import os


def expected(workers, method, args):
    n = args[0] if args else 0
    assert n <= 3000
    if method == "startOrder":
        assert workers == 1
        return list(range(n))
    if method in ("runAll", "chain"):
        return n
    if method == "together":
        assert n >= workers  # so that every worker is needed
        return [workers, workers]
    if method == "submitWhileBusy":
        return [n, n + workers]
    if method == "withFailures":
        return sum(1 for i in range(n) if i % 3)
    if method == "afterShutdown":
        return [0, 0]
    return False  # spinsWhileIdle


def case(cid, workers, calls, explanation=None):
    assert 1 <= workers <= 12
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [workers],
        "calls": [{"method": m, "args": a} for m, a in calls],
        "expected": [expected(workers, m, a) for m, a in calls],
    }
    if explanation:
        t["explanation"] = explanation
    return t


tests = [
    case("s1-one-worker", 1, [("startOrder", [5]), ("runAll", [20])],
         "One worker starts the jobs in the order in which they were submitted. Jobs may still be in line when shutdown is called, and all 20 run."),
    case("s2-together", 3, [("together", [6])],
         "With three workers, three of the six jobs run at the same time and never more. Over both rounds the same three threads did everything."),
    case("s3-failures", 2, [("withFailures", [7]), ("afterShutdown", [])],
         "Jobs 0, 3 and 6 throw, and the other four run. After shutdown submit returns false (0), and the job never runs."),
    case("idle", 4, [("spinsWhileIdle", [])]),
    case("busy-one", 1, [("submitWhileBusy", [50])]),
    case("busy-many", 5, [("submitWhileBusy", [500])]),
    case("chain-one", 1, [("chain", [200])]),
    case("chain-many", 6, [("chain", [1000])]),
    case("all-twelve", 12, [("together", [12]), ("together", [30])]),
    case("failures-one-worker", 1, [("withFailures", [100]), ("startOrder", [300])]),
    case("failures-many", 8, [("withFailures", [1000])]),
    case("stop-at-once", 12, [("runAll", [0]), ("afterShutdown", []), ("runAll", [1]), ("runAll", [0]), ("runAll", [2])]),
    case("large", 8, [("runAll", [3000]), ("runAll", [3000])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
