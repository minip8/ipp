"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing the prices of the last days with each pattern on every day."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(prices, buy, sell):
    def fits(day, pattern):
        first = day - len(pattern)
        return first >= 0 and all((prices[first + j + 1] - prices[first + j]) * p > 0 for j, p in enumerate(pattern))
    held, out = 0, []
    for day in range(len(prices)):
        if fits(day, sell): held = max(0, held - 1)
        held += fits(day, buy)
        out.append(held)
    return out


def case(id, hidden, prices, buy, sell, explanation=None):
    got = mod.Solution().coinsHeld(list(prices), list(buy), list(sell))
    if len(prices) <= 3000: assert got == brute(prices, buy, sell), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "coinsHeld", "args": [prices, buy, sell]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def walk(moves, start=50):
    prices = [start]
    for m in moves: prices.append(prices[-1] + m)
    low = min(prices)
    return [p - low + 1 for p in prices]


def rand(rng, n, buy_len, sell_len, flat):
    """Moves stitched from pieces of both patterns, so that long partial and overlapping matches happen."""
    buy = [rng.choice([1, -1]) for _ in range(buy_len)]
    sell = [rng.choice([1, -1]) for _ in range(sell_len)]
    moves = []
    for _ in range(n):
        piece = rng.choice([buy, sell])
        moves += piece[rng.choice([0, 0, rng.randrange(len(piece))]):]
        if rng.random() < flat: moves.append(0)
        if rng.random() < 0.3: moves.append(rng.choice([1, -1]))
        if len(moves) >= n: break
    return walk(moves[:n]), buy, sell


rng = random.Random(23)
zigzag = [1, -1] * 20
tests = [
    case("s1", False, [4, 5, 6, 5, 6, 7, 7, 8], [1, 1], [1, -1],
         "buy matches on days 2 and 5 and sell on day 3. The unchanged price on day 6 breaks the run, so day 7 buys nothing."),
    case("s2", False, [3, 4, 9, 10, 12, 11, 8], [1, 1, 1], [-1],
         "Three rises in a row end on day 3 and again on day 4, so two coins are bought. The falls on days 5 and 6 sell one each."),
    case("s3", False, [5, 4, 6, 3, 7], [-1, 1], [1],
         "On day 2 both patterns match: there is no coin to sell yet, then one is bought. On day 4 one is sold and one is bought."),
    case("h-one-day", True, [10**9], [1], [-1]),
    case("h-flat", True, [7] * 12, [1], [-1]),
    case("h-too-long", True, [1, 2, 3, 4], [1, 1, 1, 1], [1, 1, 1, 1, 1]),
    case("h-whole-length", True, [1, 2, 1, 2, 3], [1, -1, 1, 1], [-1, 1]),
    case("h-same-pattern", True, walk(zigzag), [1, -1, 1], [1, -1, 1]),
    case("h-sell-with-none", True, [9, 8, 7, 6, 7, 6, 5, 6], [1], [-1]),
    case("h-flat-in-middle", True, [1, 2, 2, 3, 4, 5, 5, 4, 3, 3, 2, 1], [1, 1], [-1, -1]),
    case("h-fall-back", True, walk([1, 1, -1, 1, 1, 1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1, -1]), [1, 1, -1, 1, 1], [1, 1, 1, -1]),
    case("h-wide-prices", True, [1, 10**9, 1, 10**9, 999999999, 10**9, 10**9], [-1, 1], [1, -1, 1, -1]),
]
for i, a in enumerate([(40, 2, 3, 0.1), (200, 5, 3, 0.05), (1000, 1, 2, 0.1), (2000, 12, 9, 0.02), (3000, 300, 40, 0.0)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
half = 6000
tests.append(case("h-large", True, walk([1, -1] * (3 * half)), [-1, 1] * half, [1, -1] * half))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
