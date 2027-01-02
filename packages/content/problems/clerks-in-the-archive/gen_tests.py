"""Writes tests.json for clerks-in-the-archive. The expected time comes from a heap of the clerks' free times, with
all durations known, and solution.py is run through harness.py against it. Run: python3 gen_tests.py"""
import heapq
import json
import os
import random

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(8)


def expected(minutes, pages, clerks):
    last = 0
    for archive in minutes:
        free = [0] * clerks
        for m in archive:
            end = heapq.heappop(free) + m
            heapq.heappush(free, end)
            last = max(last, end)
    return [sum(p for row in pages for p in row if p > 0), last, min(clerks, max(map(len, minutes)))]


def case(cid, minutes, pages, clerks, explanation=None):
    assert 1 <= len(minutes) == len(pages) <= 50 and 1 <= clerks <= 20
    for m, p in zip(minutes, pages):
        assert len(m) == len(p) <= 100
        assert all(1 <= x <= 100 for x in m) and all(-1 <= x <= 10**8 for x in p)
    want = expected(minutes, pages, clerks)
    got = judged["ArchiveCheck"]().totalPages(minutes, pages, clerks)
    assert got == want, (cid, got, want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "totalPages", "args": [minutes, pages, clerks]}], "expected": [want]}
    if explanation:
        t["explanation"] = explanation
    return t


def some(archives, most, clerks, longest=100, missing=0.1, pages=500):
    sizes = [rng.randint(0, most) for _ in range(archives)]
    return ([[rng.randint(1, longest) for _ in range(n)] for n in sizes],
            [[-1 if rng.random() < missing else rng.randint(0, pages) for _ in range(n)] for n in sizes], clerks)


for _ in range(300):  # the small cases are only checked, not written
    case("check", *some(rng.randint(1, 3), 6, rng.randint(1, 4), 6))

tests = [
    case("s1-two-archives", [[5, 2, 4], [3]], [[10, 20, 30], [7]], 2,
         "Archive 0 starts box 2 at minute 2, when box 1 is done, so its last box is done at minute 6. The total is 10 + 20 + 30 + 7 = 67, and archive 0 had 2 open requests."),
    case("s2-missing-box", [[4, 1, 1]], [[12, -1, 8]], 3,
         "All three boxes are started at minute 0. Box 1 is missing and counts as 0. The last clerk is done at minute 4."),
    case("s3-one-clerk", [[2, 2], [1, 1, 1]], [[1, 2], [3, 4, 5]], 1,
         "Each archive works on one box at a time, but both work at the same time: archive 0 is done at minute 4, archive 1 at minute 3."),
    case("nothing-to-count", [[], []], [[], []], 3),
    case("one-empty-archive", [[], [7], []], [[], [9], []], 2),
    case("all-missing", [[3, 3], [5]], [[-1, -1], [-1]], 1),
    case("slow-first-box", [[100] + [1] * 30], [list(range(31))], 2),
    case("slow-archive", [[90, 95, 100], [1] * 40, [2] * 20], [[1, 1, 1], [2] * 40, [3] * 20], 3),
    case("more-clerks-than-boxes", [[9, 8, 7], [6]], [[5, 5, 5], [5]], 20),
    case("large-total", [[3] * 100 for _ in range(5)], [[10**8] * 100 for _ in range(5)], 20),
    case("one-clerk-long-line", [[100] * 60, [99] * 60], [[1] * 60, [2] * 60], 1),
    case("random-few", *some(4, 12, 3)),
    case("random-two-clerks", *some(10, 30, 2)),
    case("random-short-times", *some(12, 60, 5, 9)),
    case("large", *some(50, 100, 7)),
    case("large-many-clerks", *some(50, 100, 20, pages=10**8)),
]
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
