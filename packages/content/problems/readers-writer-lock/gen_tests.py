"""Writes tests.json for readers-writer-lock. The expected values follow from the statement alone.
Run: python3 gen_tests.py"""
import json
import os


def expected(method, args):
    if method == "readersTogether":
        return args[0]
    if method == "writersCount":
        return args[0] * args[1]
    if method == "mixed":
        readers, writers, rounds = args
        assert readers + writers <= 16
        return [writers * rounds, 0]
    if method == "readersBehindWriter":
        return [0, args[0]]
    if method == "writerComesBetween":
        return ["reader A in", "reader A out", "writer in", "writer out", "reader B in", "reader B out"]
    return method == "writerAmongReaders"  # spinsWhileWaiting: false


def case(cid, calls, explanation=None):
    assert all(a[0] <= 16 for _, a in calls if a)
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
    case("s1-together", [("readersTogether", [3]), ("writersCount", [2, 50])],
         "Three readers are inside at the same time. Two writers add one 50 times each, and no addition is lost because they are never inside together."),
    case("s2-behind", [("readersBehindWriter", [4])],
         "While the writer is inside, none of the four readers gets in. When it has left, all four do."),
    case("s3-between", [("writerComesBetween", [])],
         "The writer waits for reader A. Reader B arrives while the writer is waiting, so it has to wait too, although another reader is inside."),
    case("starving", [("writerAmongReaders", [2])]),
    case("starving-many", [("writerAmongReaders", [8])]),
    case("sleeps", [("spinsWhileWaiting", [])]),
    case("one-reader", [("readersTogether", [1]), ("readersBehindWriter", [1])]),
    case("sixteen-readers", [("readersTogether", [16]), ("readersBehindWriter", [15])]),
    case("writers", [("writersCount", [1, 500]), ("writersCount", [12, 100])]),
    case("one-each", [("mixed", [1, 1, 500])]),
    case("mostly-reading", [("mixed", [12, 2, 100])]),
    case("mostly-writing", [("mixed", [2, 12, 60])]),
    case("half", [("mixed", [8, 8, 80]), ("writerComesBetween", [])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
