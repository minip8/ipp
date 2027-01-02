"""Writes tests.json for many-pens-one-logbook. The expected values follow from the statement alone: a spoilt
last record leaves all the others, and nothing that was pushed is lost. Run: python3 gen_tests.py"""
import json
import os


def expected(method, args):
    if method.startswith("recover"):
        sizes = args[0]
        assert 1 <= len(sizes) <= 1000 and all(0 <= s <= 300 for s in sizes)
        return len(sizes) if method == "recoverWhole" else [len(sizes) - 1] * 2
    if method == "pushAll":
        threads, each = args
        assert 1 <= threads <= 16 and threads * each <= 1000
        return [threads * each, 0, 0, 0]
    return method == "fewSyncs"


def case(cid, calls, explanation=None):
    for i, (m, a) in enumerate(calls):
        assert m != "fewSyncs" or calls[i - 1][0] == "pushAll" and calls[i - 1][1][0] >= 8
        assert m != "spinsWhileSyncing" or 1 <= a[0] <= 16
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


WHOLE, CUT, ZEROS, DAMAGED = "recoverWhole", "recoverCut", "recoverZeros", "recoverDamaged"
ALL, FEW, SPINS = "pushAll", "fewSyncs", "spinsWhileSyncing"
tests = [
    case("s1-one-thread", [(WHOLE, [[5, 0, 12]]), (CUT, [[5, 0, 12]])],
         "All three records come back, the empty one too. Wherever the file is cut inside the third record, the first two are left."),
    case("s2-together", [(ALL, [8, 10]), (FEW, [])],
         "8 threads push 10 records each. All 80 are in the file once, those of each thread in order, and each was durable when its push returned. Pushes shared their syncs."),
    case("s3-damage", [(ZEROS, [[20, 20]]), (DAMAGED, [[20, 20]])],
         "Part of the second record reads as zeros, or one of its bytes is wrong. Only the first record is returned."),
    case("one-record", [(WHOLE, [[1]]), (CUT, [[1]]), (ZEROS, [[1]]), (DAMAGED, [[1]])]),
    case("empty-record-last", [(WHOLE, [[0]]), (WHOLE, [[0, 0, 0]]), (CUT, [[3, 0]]), (DAMAGED, [[3, 0]]), (ZEROS, [[3, 0]])]),
    case("any-bytes", [(WHOLE, [[300, 299, 256, 255, 128]]), (WHOLE, [list(range(0, 120))])]),
    case("long-tail", [(CUT, [[40, 300]]), (ZEROS, [[40, 300]]), (DAMAGED, [[40, 300]])]),
    case("short-tails", [(m, [[9, 30, s]]) for s in (2, 3, 7, 33) for m in (CUT, ZEROS, DAMAGED)]),
    case("lone-thread", [(ALL, [1, 60])]),
    case("two-threads", [(ALL, [2, 60])]),
    case("sleeps", [(SPINS, [1]), (SPINS, [12])]),
    case("twelve", [(ALL, [12, 25]), (FEW, [])]),
    case("sixteen", [(ALL, [16, 30]), (FEW, [])]),
    case("sixteen-once-each", [(ALL, [16, 1]), (ALL, [16, 1]), (ALL, [16, 1])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
