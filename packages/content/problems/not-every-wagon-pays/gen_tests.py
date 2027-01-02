"""Writes tests.json for not-every-wagon-pays. slow() tries every set of loads, wagon by wagon; for the larger cases
assign() solves the whole table as an assignment problem with row and column prices (the Hungarian method), where a pair that
loses money counts as 0. solution.py must agree with both. Run: python3 gen_tests.py"""
import json
import pathlib
import random

from solution import Solution

here = pathlib.Path(__file__).parent
rng = random.Random(706)


def slow(wagons, loads):
    best = {0: 0}  # set of loads carried so far -> highest profit
    for rent, room, leaves in wagons:
        new = dict(best)
        for done, value in best.items():
            for j, (price, size, latest) in enumerate(loads):
                if not done >> j & 1 and size <= room and leaves <= latest:
                    key = done | 1 << j
                    new[key] = max(new.get(key, -10**9), value + price - rent)
        best = new
    return max(best.values())


def assign(wagons, loads):
    n = max(len(wagons), len(loads))
    cost = [[0] * n for _ in range(n)]
    for i, (rent, room, leaves) in enumerate(wagons):
        for j, (price, size, latest) in enumerate(loads):
            if size <= room and leaves <= latest:
                cost[i][j] = min(0, rent - price)
    row, col, owner = [0] * (n + 1), [0] * (n + 1), [0] * (n + 1)
    for i in range(1, n + 1):
        owner[0], at = i, 0
        slack, came, done = [10**12] * (n + 1), [0] * (n + 1), [False] * (n + 1)
        while owner[at]:
            done[at] = True
            r, step, to = owner[at], 10**12, 0
            for j in range(1, n + 1):
                if not done[j]:
                    x = cost[r - 1][j - 1] - row[r] - col[j]
                    if x < slack[j]:
                        slack[j], came[j] = x, at
                    if slack[j] < step:
                        step, to = slack[j], j
            for j in range(n + 1):
                if done[j]:
                    row[owner[j]] += step
                    col[j] -= step
                else:
                    slack[j] -= step
            at = to
        while at:
            owner[at] = owner[came[at]]
            at = came[at]
    return -sum(cost[owner[j] - 1][j - 1] for j in range(1, n + 1))


def case(cid, wagons, loads, explanation=None):
    assert len(wagons) <= 60 and len(loads) <= 60
    assert all(0 <= r <= 10**6 and 1 <= s <= 10**6 and 0 <= t <= 10**6 for r, s, t in wagons + loads)
    expected = Solution().bestProfit(wagons, loads)
    assert expected == assign(wagons, loads), cid
    if min(len(wagons), len(loads)) <= 6 and len(loads) <= 8:
        assert expected == slow(wagons, loads), cid
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "bestProfit", "args": [wagons, loads]}], "expected": [expected]}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_rows(n, money, size, time):
    return [[rng.randint(*money), rng.randint(1, size), rng.randint(0, time)] for _ in range(n)]


def staircase(n, step):
    """Load j fits in the wagons j and j + 1 only, by size and time, so that one more load can move many wagons."""
    wagons = [[10 + rng.randint(0, 3), i + 1, i] for i in range(n)]
    loads = [[40 + step * j + rng.randint(0, 5), j + 1, j + 1] for j in range(n)]
    rng.shuffle(loads)
    return wagons, loads


for _ in range(3000):
    w = rand_rows(rng.randint(0, 5), (0, 12), 4, 4)
    g = rand_rows(rng.randint(0, 5), (0, 20), 4, 4)
    assert Solution().bestProfit(w, g) == slow(w, g) == assign(w, g), (w, g)

tests = [
    case("s1-two-of-three", [[50, 10, 8], [20, 4, 8]], [[90, 4, 8], [60, 9, 9], [15, 1, 9]],
         "90 - 20 for the first load in the second wagon, and 60 - 50 for the second load in the first wagon."),
    case("s2-at-a-loss", [[30, 5, 1], [70, 5, 1]], [[65, 5, 3], [60, 5, 3]],
         "One load in the first wagon earns 65 - 30 = 35. The second wagon costs more than either buyer pays."),
    case("s3-moves", [[10, 9, 5], [12, 4, 5]], [[50, 4, 7], [45, 8, 7]],
         "The second load fits only in the first wagon, so the first load goes in the second: 50 - 12 + 45 - 10 = 73."),
    case("nothing", [], []),
    case("no-loads", [[0, 5, 5]], []),
    case("no-wagons", [], [[5, 5, 5]]),
    case("exact-fit", [[3, 7, 9]], [[10, 7, 9]]),
    case("all-at-a-loss", [[10, 9, 0], [11, 9, 0]], [[10, 1, 0], [9, 1, 0], [0, 1, 0]]),
    case("nothing-fits", [[1, 5, 5], [1, 9, 9]], [[100, 6, 8], [100, 10, 10]]),
    case("largest-numbers", [[0, 10**6, 0]] * 60, [[10**6, 10**6, 10**6]] * 60),
    case("random-small", rand_rows(6, (0, 30), 5, 5), rand_rows(8, (0, 50), 5, 5)),
    case("random-many-wagons", rand_rows(60, (20, 90), 20, 20), rand_rows(15, (30, 120), 20, 20)),
    case("random-many-loads", rand_rows(20, (20, 90), 20, 20), rand_rows(60, (30, 120), 20, 20)),
    case("random-tight", rand_rows(60, (0, 60), 50, 50), rand_rows(60, (20, 100), 50, 50)),
    case("staircase", *staircase(30, 0)),
    case("staircase-rising", *staircase(60, 3)),
    case("large", rand_rows(60, (0, 800000), 10**6, 10**6), rand_rows(60, (200000, 10**6), 10**6, 10**6)),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
