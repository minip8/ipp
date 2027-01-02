"""Writes tests.json for loudest-corner-of-the-wood. slow() goes through all records for every window and finds each
detector's place by counting who is ahead of it; solution.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

from solution import Solution

here = pathlib.Path(__file__).parent
rng = random.Random(359)


def slow(records, starts, length, top):
    out = []
    for s in starts:
        calls = {tuple(r) for r in records if s <= r[0] < s + length}
        rows = []
        for d in {c[1] for c in calls}:
            kinds = len({c[2] for c in calls if c[1] == d})
            rows.append([d, sum(c[3] for c in calls if c[1] == d) + 50 * kinds, kinds])

        def ahead(a, b):
            return a[1] > b[1] or a[1] == b[1] and (a[2] > b[2] or a[2] == b[2] and a[0] < b[0])

        places = {sum(ahead(a, b) for a in rows): b for b in rows}
        assert len(places) == len(rows)
        out.append([places[i] for i in range(min(top, len(rows)))])
    return out


def case(cid, records, starts, length, top, explanation=None):
    assert len(records) <= 10**4 and len(starts) <= 2000 and 1 <= top <= 100 and 1 <= length <= 10**9
    assert all(0 <= t <= 10**9 and 1 <= d <= 10**5 and 1 <= s <= 50 and 1 <= v <= 120 for t, d, s, v in records)
    assert records == sorted(records, key=lambda r: r[0]) and all(0 <= s <= 10**9 for s in starts)
    expected = Solution().rankings(records, starts, length, top)
    if len(records) * len(starts) <= 10**6:
        assert expected == slow(records, starts, length, top), cid
    assert sum(s <= r[0] < s + length for s in starts for r in records) <= 200_000, cid
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "rankings", "args": [records, starts, length, top]}], "expected": [expected]}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_records(n, last, detectors, species, loudness, repeat=0.25):
    out = []
    for _ in range(n):
        if out and rng.random() < repeat:
            out.append(list(rng.choice(out[-6:])))
        else:
            out.append([rng.randint(0, last), rng.randint(1, detectors), rng.randint(1, species), rng.choice(loudness)])
    rng.shuffle(out)
    return sorted(out, key=lambda r: r[0])


for _ in range(5000):
    recs = rand_records(rng.randint(0, 9), rng.randint(0, 8), 3, 3, [1, 50, 51, 100])
    args = recs, [rng.randint(0, 9) for _ in range(3)], rng.randint(1, 6), rng.randint(1, 3)
    assert Solution().rankings(*args) == slow(*args), args

ALL = range(1, 121)
tests = [
    case("s1-one-window", [[10, 4, 1, 30], [12, 7, 1, 60], [12, 4, 2, 15], [12, 7, 1, 60], [20, 7, 3, 99]], [10], 10, 5,
         "Detector 4: 30 + 15 + 2 * 50 = 145. Detector 7: 60 + 50 = 110, because its two equal records are one call."),
    case("s2-ties", [[5, 9, 1, 60], [6, 2, 1, 110], [7, 3, 1, 50], [8, 9, 2, 50], [8, 3, 2, 60], [9, 5, 4, 40]], [0], 100, 3,
         "Detectors 3 and 9 have 110 + 100 = 210 with two species each, so the lower number comes first. Detector 2 has 160 and is third. Detector 5 has 90 and is not among the first three."),
    case("s3-more-windows", [[100, 1, 1, 10], [200, 2, 1, 10], [300, 3, 1, 10]], [0, 100, 101, 201, 301], 100, 9,
         "The window from 0 ends before 100. The one from 100 holds the call at 100 but not the one at 200. Those from 101 and 201 hold one call each, and the last one is empty."),
    case("nothing", [], [0, 5], 10, 3),
    case("no-windows", [[1, 1, 1, 1]], [], 10, 3),
    case("one-record", [[7, 1, 1, 1]], [0, 6, 7, 8, 10**9], 1, 1),
    case("all-at-one-time", [[50, d % 4 + 1, d % 3 + 1, 20 + d % 2] for d in range(24)], [0, 1, 49, 50, 51], 50, 10),
    case("species-before-number", [[1, 1, 1, 100], [1, 8, 1, 25], [1, 8, 2, 25], [1, 5, 3, 100], [1, 9, 7, 24], [1, 9, 8, 26]],
         [1], 1, 10),
    case("same-but-for-loudness", [[3, 1, 1, 40], [3, 1, 1, 41], [3, 1, 1, 40], [4, 1, 1, 40]], [3, 0], 5, 1),
    case("far-times", [[0, 1, 1, 1], [0, 2, 1, 2], [10**9, 100000, 50, 120], [10**9, 2, 1, 120]], [0, 1, 10**9], 10**9, 100),
    case("random-small", rand_records(60, 40, 5, 4, [10, 60]), list(range(0, 45)), 7, 3),
    case("random-many-ties", rand_records(400, 300, 30, 3, [50, 100], 0.4), list(range(0, 310, 7)), 60, 20),
    case("random-few-detectors", rand_records(1500, 5000, 4, 50, ALL), [rng.randint(0, 5100) for _ in range(300)], 300, 4),
    case("large", rand_records(9000, 10**6, 300, 50, ALL), [rng.randint(0, 10**6) for _ in range(1500)], 10**4, 5),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
