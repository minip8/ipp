"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against unpacking every hamper piece by piece."""
import json, random, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(cost, cash, contents):
    deals = []
    for h in sorted({r[0] for r in contents}):
        pieces, singles = [h], []
        while pieces:
            g = pieces.pop()
            inside = [r[1] for r in contents if r[0] == g for _ in range(r[2])]
            pieces += inside
            if not inside: singles.append(g)
        for way, profit in ((0, sum(cash[g] for g in singles) - cost[h]), (1, cash[h] - sum(cost[g] for g in singles))):
            if profit > 0: deals.append([h, way, profit])
    return deals


def check_input(cost, cash, contents):
    """Asserts the constraints and returns the largest number of single items in one good."""
    n = len(cost)
    assert 1 <= n == len(cash) <= 10**4 and len(contents) <= 5 * 10**4
    assert all(1 <= b <= a <= 10**9 for a, b in zip(cost, cash))
    assert all(0 <= h < n and 0 <= p < n and 1 <= c <= 10**6 for h, p, c in contents)
    assert len({(h, p) for h, p, _ in contents}) == len(contents)
    parts = {}
    for h, p, c in contents: parts.setdefault(h, []).append((p, c))
    busy = set()

    @lru_cache(None)
    def look(g):  # (single items, depth)
        if g not in parts: return 1, 0
        assert g not in busy, "cycle"
        busy.add(g)
        inside = [(look(p), c) for p, c in parts[g]]
        busy.discard(g)
        return sum(s * c for (s, _), c in inside), 1 + max(d for (_, d), _ in inside)

    seen = [look(g) for g in range(n)]
    assert max(d for _, d in seen) <= 300 and max(s for s, _ in seen) <= 10**6
    return max(s for s, _ in seen)


def case(id, hidden, cost, cash, contents, explanation=None):
    most = check_input(cost, cash, contents)
    got = mod.Solution().findDeals(list(cost), list(cash), [list(r) for r in contents])
    if most <= 2000 and len(contents) <= 200: assert got == brute(cost, cash, contents), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findDeals", "args": [cost, cash, contents]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def market(rng, singles, hampers, top_price, edge):
    """`hampers[i]` lists (part, count) with parts made earlier. Prices lie around the worth of the
    single items, `edge` percent off at most. Goods are renumbered at random."""
    prices, worth = [], []
    for _ in range(singles):
        b = rng.randint(1, top_price)
        prices.append((b + rng.randint(0, b // 50 + 1), b)); worth.append(prices[-1])
    for parts in hampers:
        buy, sell = (sum(c * worth[p][k] for p, c in parts) for k in (0, 1))
        worth.append((buy, sell))
        b = max(1, rng.randint(sell * (100 - edge) // 100, buy * (100 + edge) // 100))
        prices.append((b + rng.randint(0, b // 50 + 1), b))
    name = list(range(len(prices))); rng.shuffle(name)
    cost, cash = [0] * len(name), [0] * len(name)
    for g, (a, b) in enumerate(prices): cost[name[g]], cash[name[g]] = a, b
    rows = [[name[singles + i], name[p], c] for i, parts in enumerate(hampers) for p, c in parts]
    rng.shuffle(rows)
    return cost, cash, rows


def rand(rng, singles, count, width, most, top_price, edge):
    size, hampers = [1] * singles, []
    for _ in range(count):
        parts, total = [], 0
        for p in rng.sample(range(len(size)), min(len(size), rng.randint(1, width))):
            c = rng.randint(1, 3)
            if total + c * size[p] <= most: parts.append((p, c)); total += c * size[p]
        if not parts: parts, total = [(0, 1)], 1
        hampers.append(parts); size.append(total)
    return market(rng, singles, hampers, top_price, edge)


def layered(rng, singles, layers, tops):
    """Two hampers per layer, each holding both of the layer below, and many hampers on the last layer."""
    hampers, below = [], (0, 1)
    for k in range(layers):
        hampers += [[(below[0], 1), (below[1], 1)]] * 2
        below = (singles + 2 * k, singles + 2 * k + 1)
    for _ in range(tops):
        hampers.append([(rng.choice(below), 1), (rng.randrange(singles), rng.randint(1, 999))])
    return market(rng, singles, hampers, 100, 3)


rng = random.Random(28)
chain = [[(0, 1)]] + [[(i, 1)] for i in range(1, 300)]
tests = [
    case("s1", False, [5, 9, 12, 16, 37, 25], [4, 7, 10, 14, 35, 23],
         [[3, 0, 2], [3, 1, 1], [4, 3, 2], [4, 2, 1], [5, 1, 1], [5, 2, 1]],
         "Hamper 4 costs 37 and its single items bring 4 * 4 + 2 * 7 + 10 = 40. The single items of hamper 5 cost 9 + 12 = 21 and it sells for 23. Hamper 3 earns nothing either way."),
    case("s2", False, [20, 11, 3], [18, 8, 2], [[0, 1, 1], [1, 2, 4]],
         "Hamper 1 holds four of good 2, which cost 12 and bring 8: no deal at 11 and 8. Hamper 0 holds hamper 1, so the same four items, and sells for 18: 18 - 12 = 6."),
    case("s3", False, [10, 30, 33], [10, 30, 29], [[1, 0, 3], [2, 0, 3]],
         "Three of good 0 cost 30 and bring 30. Hamper 1 has exactly that price and hamper 2 costs more and brings less, so there is no deal."),
    case("h-no-hampers", True, [4], [4], []),
    case("h-by-one-cent", True, [7, 13, 14, 15, 16], [7, 13, 14, 15, 16], [[i, 0, 2] for i in range(1, 5)]),
    case("h-wide-spread", True, [100, 150, 99, 300], [50, 120, 98, 201], [[1, 0, 2], [2, 0, 2], [3, 0, 2]]),
    case("h-huge-profit", True, [10**9, 1, 1, 10**9], [10**9, 1, 1, 10**9], [[1, 0, 10**6], [3, 2, 10**6]]),
    case("h-inner-price-lies", True, [10, 1, 10**9, 20], [10, 1, 10**9, 20], [[1, 0, 2], [2, 0, 2], [3, 1, 1], [3, 2, 1]]),
]
for i, (s, c, w, most, price, edge) in enumerate([(2, 3, 2, 20, 9, 30), (4, 8, 3, 100, 20, 20), (6, 30, 4, 500, 50, 10), (10, 60, 3, 2000, 1000, 5), (40, 40, 5, 300, 10**6, 3)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, s, c, w, most, price, edge)))
tests.append(case("h-deep-chain", True, *market(rng, 1, chain, 10**6, 4)))
tests.append(case("h-dense", True, *rand(rng, 100, 300, 12, 10**6, 900, 2)))
tests.append(case("h-shared-layers", True, *layered(rng, 150, 18, 2200)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
