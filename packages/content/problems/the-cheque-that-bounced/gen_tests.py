"""Regenerates tests.json deterministically from the Python reference solution, cross-checked two
ways: the rules followed step by step on plain lists, and the day run again without the bounced buyers."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def day(log, skip=()):
    """Copy per buyer, by scanning a list of unsold copies; buyers in `skip` take nothing."""
    unsold, got, copies = [], [], 0
    for kind, title, amount in log:
        if kind == 0:
            unsold.append((amount, copies, title)); copies += 1
            continue
        fits = [c for c in unsold if c[2] == title and c[0] <= amount]
        if fits and len(got) not in skip:
            unsold.remove(min(fits)); got.append(min(fits)[1])
        else: got.append(-1)
    return got


def by_the_rules(log, got, bounced):
    prices = [a for k, _, a in log if k == 0]
    pile, rows = [], []
    for i, (_, title, limit) in enumerate([r for r in log if r[0] == 1]):
        if i in bounced: pile.append((title, prices[got[i]])); continue
        mine = [p for t, p in pile if t == title]
        if not mine: continue
        if got[i] >= 0 and min(mine) < prices[got[i]]:
            pile.remove((title, min(mine))); pile.append((title, prices[got[i]])); rows.append([i, min(mine) - prices[got[i]]])
        elif got[i] < 0 and min(mine) <= limit:
            pile.remove((title, min(mine))); rows.append([i, min(mine)])
    return rows


def case(id, hidden, log, bounced, explanation=None):
    """`bounced` is a list, or a function from what the buyers got to one."""
    assert 1 <= len(log) <= 10**5
    assert all(k in (0, 1) and 0 <= t <= 10**9 and 1 <= a <= 10**9 for k, t, a in log)
    fair = mod.BookFair()
    got = fair.trade([list(r) for r in log])
    if callable(bounced): bounced = bounced(got)
    assert bounced == sorted(set(bounced)) and all(0 <= b < len(got) and got[b] >= 0 for b in bounced)
    rows = fair.repair(list(bounced))
    if len(log) <= 1000:
        assert got == day(log) and rows == by_the_rules(log, got, bounced), id
        prices = [a for k, _, a in log if k == 0] + [0]  # copy -1 costs nothing
        again = day(log, set(bounced))
        assert rows == [[i, prices[b] - prices[a]] for i, (a, b) in enumerate(zip(got, again)) if i not in bounced and prices[a] != prices[b]], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "trade", "args": [log]}, {"method": "repair", "args": [bounced]}], "expected": [got, rows]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, titles, dearest, brings, extra=0):
    """Random events; limits may go `extra` above the dearest price."""
    return [[0, rng.randrange(titles), rng.randint(1, dearest)] if rng.random() < brings else [1, rng.randrange(titles), rng.randint(1, dearest + extra)] for _ in range(n)]


def some(rng, share): return lambda got: [i for i, c in enumerate(got) if c >= 0 and rng.random() < share]


rng = random.Random(3)
tests = [
    case("s1", False, [[0, 7, 10], [0, 7, 14], [0, 7, 19], [1, 7, 15], [1, 7, 15], [1, 7, 30], [1, 7, 20]], [0],
         "Copies 0 and 1 go to buyers 0 and 1, and buyer 3 finds nothing. Copy 0 comes back and moves to buyer 1, copy 1 to buyer 2, and copy 2 to buyer 3."),
    case("s2", False, [[0, 1, 5], [1, 1, 9], [0, 1, 8], [1, 1, 9], [1, 1, 4], [0, 1, 6], [1, 1, 6]], [1],
         "Buyer 0 asked before buyer 1's copy for 8 came back. Buyer 2 pays at most 4, and buyer 3 already has a copy for 6, which is cheaper than 8."),
    case("s3", False, [[0, 1, 5], [0, 2, 5], [0, 1, 5], [1, 1, 5], [1, 2, 7], [1, 1, 6], [1, 2, 3], [1, 2, 5]], [0, 1],
         "Of the two copies of title 1 for 5, buyer 0 gets copy 0. Buyer 2 paid 5 as well, so the returned copy is no cheaper. The copy of title 2 is too dear for buyer 3, and buyer 4 pays 5 for it."),
    case("h-no-buyer", True, [[0, 3, 4]], []),
    case("h-no-copy", True, [[1, 3, 4], [0, 3, 4]], []),
    case("h-none-bounced", True, [[0, 0, 4], [1, 0, 4], [1, 0, 4]], []),
    case("h-all-bounced", True, [[0, 1, 4], [0, 1, 6], [1, 1, 10], [1, 1, 10], [1, 1, 3], [1, 1, 5], [1, 1, 6]], [0, 1]),
    case("h-dear", True, [[0, 10**9, 1], [0, 10**9, 10**9], [1, 10**9, 10**9], [1, 10**9, 10**9], [1, 10**9, 10**9]], [0]),
    case("h-chain", True, [[0, 5, p] for p in range(1, 201)] + [[1, 5, 1000]] * 205, [0, 50, 51]),
    case("h-came-later", True, [[0, 1, 9], [1, 1, 9], [0, 1, 2], [1, 1, 9], [0, 1, 5], [1, 1, 9], [1, 1, 9]], [1]),
]
for i, (n, titles, dearest, brings, extra, share) in enumerate([(20, 2, 6, .5, 2, .3), (100, 3, 5, .5, 0, .3), (300, 4, 1000, .6, 500, .2), (600, 1, 50, .5, 10, .1), (900, 200, 10**9, .5, 0, .5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, titles, dearest, brings, extra), some(rng, share)))
# One title, everything brought first: a scan per buyer takes about the whole time limit in Python.
tests.append(case("h-large", True, [[0, 1, rng.randint(1, 9999)] for _ in range(4000)] + [[1, 1, 9999]] * 4100, some(rng, .05)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
