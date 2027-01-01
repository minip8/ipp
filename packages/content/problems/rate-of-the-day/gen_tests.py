"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over all rates for every sale, with exact fractions."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(sales, rates):
    answer = []
    for day in sorted({s[0] for s in sales}):
        worth = []
        for when, currency, amount in sales:
            started = [(start, rate) for c, start, rate in rates if c == currency and start <= day]
            if when == day and started: worth.append(Fraction(amount * max(started)[1], 10000))
        if worth: answer.append([day, math.floor(sum(worth) + Fraction(1, 2))])
    return answer


def case(id, hidden, sales, rates, explanation=None):
    assert 1 <= len(sales) <= 10**5 and len(rates) <= 10**5, id
    assert all(0 <= d <= 10**9 and 0 <= c <= 10**9 and 1 <= a <= 10**6 for d, c, a in sales), id
    assert all(0 <= c <= 10**9 and 0 <= s <= 10**9 and 1 <= r <= 10**6 for c, s, r in rates), id
    assert len({(c, s) for c, s, _ in rates}) == len(rates), id
    got = mod.Solution().dailyTotals([list(s) for s in sales], [list(r) for r in rates])
    if len(sales) <= 300: assert got == brute(sales, rates), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "dailyTotals", "args": [sales, rates]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, days, currencies, top):
    sales = [[rng.randrange(days), rng.randrange(currencies), rng.randint(1, top)] for _ in range(n)]
    starts = {(rng.randrange(currencies), rng.randrange(days)) for _ in range(m)}
    rates = [[c, s, rng.randint(1, top)] for c, s in sorted(starts)]
    rng.shuffle(rates)
    return sales, rates


rng = random.Random(14)
B, M = 10**9, 10**6
tests = [
    case("s1", False, [[4, 7, 1000], [5, 7, 1000], [5, 2, 333], [1, 2, 50]], [[7, 5, 12000], [7, 1, 11000], [2, 3, 5000]],
         "Day 4: 1000 * 1.1. Day 5: 1000 * 1.2 + 333 * 0.5 = 1366.5, rounded up. The sale on day 1 is left out because currency 2 has its first rate on day 3."),
    case("s2", False, [[2, 1, 1], [2, 1, 1], [3, 1, 1]], [[1, 0, 5000]],
         "On day 2 two sales of half a cent make exactly 1 cent. On day 3 a single half cent is rounded up to 1."),
    case("s3", False, [[9, 3, 100], [6, 3, 100], [6, 4, 100]], [[3, 9, 20000], [4, 7, 30000], [3, 2, 10000]],
         "Currency 3 is worth 1 on day 6 and 2 from day 9 on. The rate of currency 4 starts one day after its sale."),
    case("h-no-rates", True, [[1, 1, 100], [2, 2, 100]], []),
    case("h-all-too-early", True, [[1, 1, 100], [2, 1, 100]], [[1, 3, 10000], [2, 0, 10000]]),
    case("h-rounds-to-zero", True, [[5, 1, 1], [6, 1, 2], [7, 1, 3]], [[1, 0, 2499]]),
    case("h-just-below-half", True, [[1, 1, 1], [1, 2, 1], [2, 1, 1]], [[1, 0, 4999], [2, 0, 1]]),
    case("h-thirds", True, [[1, 1, 1]] * 3 + [[2, 1, 1]] * 4 + [[3, 1, 1]] * 5, [[1, 1, 3333]]),
    case("h-change-every-day", True, [[d, 0, 10] for d in range(12, 0, -1)], [[0, d, d * 1000] for d in range(2, 12)]),
    case("h-ends-of-range", True, [[0, 0, M], [B, B, M], [B, 0, 1], [B - 1, B, M]], [[0, 0, M], [B, B, 1]]),
    case("h-big-day", True, [[B, 5, M]] * 1500, [[5, B, M], [5, B - 1, 1]]),
]
for i, a in enumerate([(8, 5, 6, 3, 20), (40, 15, 12, 4, 10**4), (150, 60, 40, 5, M), (300, 200, 1000, 3, 10**5), (300, 40, 30, 60, 300)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 3900, 3800, 10**5, 2, 9999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
