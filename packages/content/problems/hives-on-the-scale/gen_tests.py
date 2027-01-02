"""Writes tests.json for hives-on-the-scale. slow() restates the given C++ code step by step and fast() is the one-pass
version; they must agree on random logs. Run: python3 gen_tests.py"""
import json
import pathlib
import random

here = pathlib.Path(__file__).parent
rng = random.Random(229)


def slow(hive, grams):
    rows = []
    for h in dict.fromkeys(hive):
        at = [i for i, x in enumerate(hive) if x == h]
        w = [grams[i] for i in at]
        changes = [b - a for a, b in zip(w, w[1:])]
        rows.append([h, len(w), sum(c * c for c in changes), max([b - a for a, b in zip(at, at[1:])], default=0),
                     sum((a ^ b) < 0 for a, b in zip(changes, changes[1:])),
                     sum(w[i] in w[:i] for i in range(len(w)))])
    out = []
    while rows:
        best = 0
        for i in range(len(rows)):
            if rows[i][2] > rows[best][2]:
                best = i
        out.append(rows.pop(best))
    return out


def fast(hive, grams):
    rows, last, shown = {}, {}, {}
    for i, (h, g) in enumerate(zip(hive, grams)):
        if h not in rows:
            rows[h], shown[h] = [h, 1, 0, 0, 0, 0], {g}
            last[h] = (i, g, None)
            continue
        row, (p, before, falling) = rows[h], last[h]
        row[1] += 1
        row[2] += (g - before) ** 2
        row[3] = max(row[3], i - p)
        row[4] += falling is not None and falling != (g < before)
        row[5] += g in shown[h]
        shown[h].add(g)
        last[h] = (i, g, g < before)
    return sorted(rows.values(), key=lambda r: -r[2])


def large(entries, hives, spread, seed):
    x, hive, grams = seed, [], []
    for i in range(2 * entries):
        x = (x * 6364136223846793005 + 1442695040888963407) % 2**64
        if i % 2:
            grams.append((x >> 33) % spread)
        else:
            hive.append(1 + (x >> 33) % hives)
    check(hive, grams)
    rows = fast(hive, grams)
    digest = 0
    for row in rows:
        for v in row:
            digest = (digest * 1000003 + v % 1000000007) % 1000000007
    return [len(rows)] + [v for row in rows[:2] for v in row] + [digest]


def check(hive, grams):
    assert len(hive) == len(grams) <= 200_000
    assert all(1 <= h <= 10**9 for h in hive) and all(0 <= g <= 50_000 for g in grams)


def case(cid, calls, explanation=None):
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [], "calls": [], "expected": []}
    for args in calls:
        if len(args) == 2:
            check(*args)
            assert slow(*args) == fast(*args), cid
            t["calls"].append({"method": "summary", "args": list(args)})
            t["expected"].append(slow(*args))
        else:
            t["calls"].append({"method": "largeLog", "args": list(args)})
            t["expected"].append(large(*args))
    if explanation:
        t["explanation"] = explanation
    return t


def rand_log(n, hives, spread):
    return [rng.randint(1, hives) for _ in range(n)], [rng.randrange(spread) for _ in range(n)]


for _ in range(4000):
    args = rand_log(rng.randint(0, 14), rng.randint(1, 5), rng.choice([2, 3, 5, 50_001]))
    assert slow(*args) == fast(*args), args

tests = [
    case("s1-two-hives", [([7, 3, 7, 7, 3], [500, 900, 520, 510, 905])],
         "Hive 7 changes by +20 and -10: roughness 400 + 100, one turn, and its longest gap is from entry 0 to entry 2. Hive 3 changes by +5: roughness 25, gap 3. The rougher hive comes first."),
    case("s2-repeats", [([4, 4, 4, 4, 9], [300, 310, 300, 310, 700])],
         "Hive 4 goes up, down and up again, so it turns twice, and its last two weights have been seen before. Hive 9 was weighed once."),
    case("s3-large", [(200000, 2000, 50001, 1)],
         "A log of 200,000 entries with 2,000 hives. The first number is the number of rows, then follow the first two rows. The last number depends on all rows and their order."),
    case("empty-and-one", [([], []), ([10**9], [0]), ([5, 5], [50000, 0])]),
    case("equal-roughness", [([8, 2, 5, 8, 2, 5, 1], [10, 20, 30, 13, 17, 33, 4]), ([3, 2, 1], [5, 5, 5])]),
    case("many-equal", [rand_log(300, 120, 2)]),
    case("no-change", [([1] * 8, [5, 5, 4, 4, 5, 5, 3, 3]), ([1] * 6, [5, 5, 5, 5, 5, 5]), ([2] * 4, [9, 8, 8, 7])]),
    case("big-changes", [([6] * 9 + [7] * 3, [0, 50000] * 4 + [0] + [1, 50000, 2])]),
    case("random-small", [rand_log(12, 3, 4) for _ in range(40)]),
    case("random-medium", [rand_log(600, h, s) for h, s in ((1, 50001), (10, 30), (300, 50001), (10**9, 9))]),
    case("large-one-hive", [(200000, 1, 50001, 2)]),
    case("large-one-weight", [(200000, 1, 1, 3)]),
    case("large-all-different", [(200000, 10**9, 50001, 4)]),
    case("large-many-hives", [(200000, 60000, 50001, 5)]),
    case("large-many-ties", [(200000, 100000, 3, 6)]),
    case("large-few-hives", [(200000, 5, 50001, 7)]),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
