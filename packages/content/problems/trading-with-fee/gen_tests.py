"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an exhaustive search over trade plans on small inputs."""
import json, random, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def exhaustive(prices, fee):
    @lru_cache(maxsize=None)
    def best(i, bought):  # bought: price paid for the share held, or None
        if i == len(prices):
            return 0
        skip = best(i + 1, bought)
        if bought is None:
            return max(skip, best(i + 1, prices[i]) )
        return max(skip, prices[i] - bought - fee + best(i + 1, None))
    return best(0, None)


def case(id, hidden, prices, fee, explanation=None):
    got = mod.Solution().maxProfit(list(prices), fee)
    if len(prices) <= 60:
        assert got == exhaustive(tuple(prices), fee), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "maxProfit", "args": [prices, fee]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(31)
tests = [
    case("s1", False, [1, 3, 2, 8, 4, 9], 2, "Buy 1, sell 8; buy 4, sell 9: 5 + 3."),
    case("s2", False, [1, 3, 7, 5, 10, 3], 3, "Buy 1, sell 10 in one trade: 10 - 1 - 3 = 6."),
    case("s3", False, [9, 8, 7, 1], 0, "Prices only fall: do nothing."),
    case("h-one-day", True, [5], 1),
    case("h-zero-fee", True, [1, 2, 1, 2, 1, 2], 0),
    case("h-fee-eats-gain", True, [1, 3, 1, 3], 2),
    case("h-zigzag", True, [1, 10, 1, 10, 1, 10], 8),
    case("h-max", True, [1, 10**9] * 4, 0),
]
for i, (n, hi, fee) in enumerate([(8, 10, 1), (20, 50, 5), (60, 100, 10), (60, 10**9, 10**8)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(1, hi) for _ in range(n)], fee))
tests.append(case("h-large", True, [rng.randint(1, 10**9) for _ in range(15000)], 10**7))
walk, p = [], 500000
for _ in range(25000):
    p = max(1, p + rng.randint(-300, 300)); walk.append(p)
tests.append(case("h-large-walk", True, walk, 150))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
