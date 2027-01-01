"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every sequence of swaps (few goods) or an exact (max, times) matrix power (many goods), both in
whole numbers."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
ONE = 10**6


def every_walk(rates):
    """The largest product of a closed walk of 1 to n swaps, in units of 10^(-6n)."""
    n, best = len(rates), 0
    for k in range(1, n + 1):
        for walk in itertools.product(range(n), repeat=k):
            p = 1
            for a, b in zip(walk, walk[1:] + walk[:1]): p *= rates[a][b]
            best = max(best, p * ONE ** (n - k))
    return best


def power(rates):
    n = len(rates)
    times = lambda a, b: [[max(x * y for x, y in zip(row, col)) for col in zip(*b)] for row in a]
    result, base, e = None, rates, n
    while e:
        if e & 1: result = base if result is None else times(result, base)
        e >>= 1
        if e: base = times(base, base)
    return max(result[i][i] for i in range(n))


def case(id, hidden, rates, want, explanation=None):
    n = len(rates)
    assert 1 <= n <= 40 and all(len(r) == n and r[i] == ONE for i, r in enumerate(rates))
    assert all(1 <= x <= 10**9 for r in rates for x in r)
    exact, fee_line = power(rates), 10001 * ONE**n // 10**4
    assert abs(exact - fee_line) * 10**8 >= ONE**n, f"{id}: too close to call"
    if n <= 5: assert exact == every_walk(rates), id
    got = mod.Solution().worthTheTrip([list(r) for r in rates])
    assert got == (exact > fee_line) == want, (id, exact / ONE**n)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "worthTheTrip", "args": [rates]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def fair(rng, n, low, high, spread=1.0):
    """Rates from hidden prices, each worse than the fair rate by a factor between low and high."""
    price = [spread ** rng.uniform(-1, 1) for _ in range(n)]
    return [[ONE if i == j else max(1, int(ONE * price[i] / price[j] * (1 - rng.uniform(low, high)))) for j in range(n)] for i in range(n)]


def loop(rng, n, length, gain, low=0.01, high=0.05):
    """Losing rates everywhere, except along one loop that multiplies the amount by gain."""
    r = fair(rng, n, low, high)
    at = rng.sample(range(n), length)
    for a, b in zip(at, at[1:]): r[a][b] = ONE
    r[at[-1]][at[0]] = round(ONE * gain)
    return r


rng = random.Random(26)
s1 = [[ONE, 500000, 1900000], [1900000, ONE, 4000000], [500100, 240000, ONE]]
s2 = [[ONE, 500000, 1900000], [1900000, ONE, 4000000], [500040, 240000, ONE]]
s3 = [[ONE, 2000000, 900000, 900000], [500030, ONE, 450000, 450000], [900000, 1800000, ONE, 900000], [900000, 1800000, 900000, ONE]]
tests = [
    case("s1", False, s1, True, "0 to 1 to 2 to 0 turns 1000 grams into 1000.2, and the porter takes 0.1."),
    case("s2", False, s2, False, "The best trip, 0 to 1 to 2 to 0, turns 1000 grams into 1000.08. After the fee of 0.1 that is less than 1000."),
    case("s3", False, s3, True, "0 to 1 to 0 turns 1000 grams into 1000.06, which is less than the fee. With the four swaps 0 to 1 to 0 to 1 to 0 you get 1000.12, which is more."),
    case("h-one-good", True, [[ONE]], False),
    case("h-two-goods", True, [[ONE, 3], [10**9, ONE]], False),
    case("h-two-goods-pay", True, [[ONE, 1001], [10**9, ONE]], True),
    case("h-all-equal", True, [[ONE] * 6 for _ in range(6)], False),
    case("h-small-gain-not-enough-rounds", True, loop(rng, 9, 2, 1.00002), False),
    case("h-small-gain-enough-rounds", True, loop(rng, 12, 2, 1.00002), True),
    case("h-odd-loop-rounds", True, loop(rng, 11, 3, 1.00004), True),
    case("h-odd-loop-too-few-rounds", True, loop(rng, 8, 3, 1.00004), False),
    case("h-full-loop", True, loop(rng, 15, 15, 1.0003), True),
    case("h-full-loop-below-fee", True, loop(rng, 15, 15, 1.00009), False),
    case("h-wide-rates", True, fair(rng, 20, 0.0001, 0.01, 30), False),
]
tests += [
    case("h-small-full-loop", True, loop(rng, 5, 5, 1.00008), False),
    case("h-small-random", True, fair(rng, 5, -0.01, 0.01, 3), True),
    case("h-large-full-loop", True, loop(rng, 40, 40, 1.00012), True),
    case("h-large-full-loop-below-fee", True, loop(rng, 40, 40, 1.00009), False),
    case("h-large-just-over", True, loop(rng, 40, 2, 1.000006), True),
    case("h-large-just-under", True, loop(rng, 40, 2, 1.000004), False),
    case("h-large-market", True, fair(rng, 40, 0.00001, 0.02, 20), False),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
