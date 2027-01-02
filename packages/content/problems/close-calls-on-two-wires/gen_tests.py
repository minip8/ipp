"""Writes tests.json for close-calls-on-two-wires. The expected pairs come from comparing everything with
everything. Run: python3 gen_tests.py"""
import json
import os
import random


def expected(limit, method, args):
    if method == "steps":
        sent, ended, out = {1: [], 2: []}, set(), []
        for wire, value in args[0]:
            assert wire in (1, 2) and wire not in ended
            if value == -1:
                ended.add(wire)
                out.append([])
                continue
            assert 0 <= value <= 10**9 and (not sent[wire] or value > sent[wire][-1])
            sent[wire].append(value)
            near = [o for o in sent[3 - wire] if abs(o - value) < limit]
            out.append(sorted([value, o] if wire == 1 else [o, value] for o in near))
        return out + [[]]
    if method == "oneSilent":
        silent, value, count = args
        assert silent in (1, 2) and -1 <= value <= 10**9 and 1 <= count <= 20000
        return [sum(abs(i - value) < limit for i in range(count)) if value >= 0 else 0, 0]
    if method == "longRun":
        count, (g, h) = args
        assert count <= 20000 and g >= 1 and h >= 1 and count * max(g, h) <= 10**9
        pairs = first = second = 0
        for i in range(count):
            a = i * g
            for j in range(max(0, (a - limit) // h), min(count - 1, (a + limit) // h) + 1):
                if abs(a - j * h) < limit:
                    pairs, first, second = pairs + 1, first + a, second + j * h
        return [pairs, first, second, 0]
    return False  # spinsWhileSilent


def case(cid, limit, calls, explanation=None):
    assert 1 <= limit <= 1000
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [limit],
        "calls": [{"method": m, "args": a} for m, *a in calls],
        "expected": [expected(limit, m, a) for m, *a in calls],
    }
    if explanation:
        t["explanation"] = explanation
    return t


def rand(seed, n, gap, keep):
    """keep: the chance that the same wire sends again."""
    rng = random.Random(seed)
    last, wire, out = {1: 0, 2: 0}, 1, []
    for _ in range(n):
        if rng.random() > keep:
            wire = 3 - wire
        last[wire] = max(last[wire] + 1, min(last.values()) + rng.randint(1, gap)) if rng.random() < 0.7 else last[wire] + rng.randint(1, gap)
        out.append([wire, last[wire]])
    return out


END1, END2 = [1, -1], [2, -1]
tests = [
    case("s1-steps", 3, [("steps", [[1, 10], [1, 11], [2, 12], [2, 13], [1, 15], END1, END2])],
         "12 is closer than 3 to both 10 and 11. 13 is closer than 3 to 11, but not to 10. 15 finds 13, but is exactly 3 away from 12."),
    case("s2-silent", 2, [("oneSilent", 2, 4, 1000)],
         "Only 3, 4 and 5 are close enough to 4. The readings after that are of no use yet, and must not pile up."),
    case("s3-long-run", 1, [("longRun", 100, [2, 3])],
         "The values must be equal, so they are multiples of 6, up to 198: 34 pairs."),
    case("other-wire-first", 3, [("steps", [[2, 5], [2, 6], [2, 7], [1, 7], [1, 8], [1, 9], [1, 10], END2, END1])]),
    case("one-wire-ends", 4, [("steps", [[1, 5], [1, 7], END1, [2, 2], [2, 4], [2, 8], [2, 10], [2, 11], [2, 50], END2]),
                              ("steps", [[2, 100], END2, [1, 1], [1, 98], [1, 101], [1, 103], [1, 104], [1, 105], END1])]),
    case("far-behind", 5, [("steps", [[1, 1000000], [2, 1], [2, 2], [2, 999995], [2, 999996], [2, 1000004], [1, 1000008], [1, 1000009], [2, 10**9], [1, 10**9]])]),
    case("nothing", 7, [("steps", []), ("steps", [END1, END2]), ("steps", [END2, [1, 0], [1, 1], END1]), ("steps", [[2, 0], [2, 3], END1, END2])]),
    case("limit-one", 1, [("steps", [[1, 3], [2, 3], [2, 4], [1, 4], [1, 6], [2, 5], [2, 6], [2, 7], [1, 8], [2, 8]])]),
    case("runs-ahead", 3, [("oneSilent", 1, 0, 4000), ("oneSilent", 2, 0, 4000), ("oneSilent", 1, -1, 4000), ("oneSilent", 2, -1, 4000)]),
    case("far-behind-many", 3, [("oneSilent", 1, 50000, 3000), ("oneSilent", 2, 50000, 3000), ("oneSilent", 1, 1500, 3000), ("oneSilent", 2, 2999, 3000)]),
    case("sleeps", 2, [("spinsWhileSilent", 1), ("spinsWhileSilent", 2)]),
    case("random-close", 10, [("steps", rand(1, 250, 8, 0.5))]),
    case("random-runs", 25, [("steps", rand(2, 250, 20, 0.85))]),
    case("random-sparse", 3, [("steps", rand(3, 300, 12, 0.6))]),
    case("long-run", 30, [("longRun", 2500, [3, 5]), ("longRun", 2500, [7, 2])]),
    case("long-run-wide", 1000, [("longRun", 1000, [100, 90])]),
    case("long-run-sparse", 50, [("longRun", 3000, [40, 1])]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
