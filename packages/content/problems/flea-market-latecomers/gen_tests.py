"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against sorting the reachable prices for every visitor, and on tiny cases against every subset."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def greedy(prices, start, budget):
    items = 0
    for p in sorted(prices[start:]):
        budget -= p
        if budget < 0: break
        items += 1
    return items


def subsets(prices, start, budget):
    reach = prices[start:]
    return max(k for k in range(len(reach) + 1) if any(sum(c) <= budget for c in itertools.combinations(reach, k)))


def case(id, hidden, prices, starts, budgets, explanation=None):
    got = mod.Solution().mostItems(list(prices), list(starts), list(budgets))
    if len(prices) <= 1000: assert got == [greedy(prices, s, b) for s, b in zip(starts, budgets)], id
    if len(prices) <= 8: assert got == [subsets(prices, s, b) for s, b in zip(starts, budgets)], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostItems", "args": [prices, starts, budgets]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, q, price, budget, latest=None):
    latest = n if latest is None else latest
    return ([rng.randint(1, price) for _ in range(n)], [rng.randrange(latest) for _ in range(q)], [rng.randint(0, budget) for _ in range(q)])


rng = random.Random(245)
for _ in range(300):
    n = rng.randint(1, 8)
    case("tiny", True, *rand(rng, n, 5, rng.choice([2, 10]), rng.choice([5, 40])))
tests = [
    case("s1", False, [2, 9, 4, 3, 8], [0, 1, 4, 2], [9, 10, 7, 15],
         "Visitor 0 buys for 2 + 4 + 3, visitor 1 for 4 + 3, visitor 2 cannot pay 8, and visitor 3 buys for 4 + 3 + 8."),
    case("s2", False, [5, 5, 5, 5], [0, 0, 2, 3], [12, 20, 100, 5],
         "Visitor 0 can pay for two items at 5, visitor 1 for all four. Visitors 2 and 3 reach only two stalls and one stall."),
    case("s3", False, [1, 1, 50, 6], [2, 0, 2], [6, 8, 56],
         "Visitor 0 enters after the two items for 1 and buys the one for 6. Visitor 1 buys for 1 + 1 + 6. Visitor 2 spends exactly 56 on both items."),
    case("h-one-yes", True, [7], [0], [7]),
    case("h-one-no", True, [7, 7], [1, 0], [6, 0]),
    case("h-big-sums", True, [10**9] * 50, [0, 49, 10], [10**9, 10**9, 10**9 - 1]),
    case("h-same-start", True, [4, 1, 3, 2, 5], [1] * 12, list(range(12))),
    case("h-rising", True, list(range(1, 41)), list(range(0, 40, 3)), [100] * 14),
    case("h-falling", True, list(range(40, 0, -1)), list(range(39, -1, -3)), [100] * 14),
]
for i, a in enumerate([(30, 30, 3, 60), (200, 200, 50, 3000), (256, 200, 10**9, 10**9), (255, 200, 1000, 60000), (1000, 600, 100, 30000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 11000, 6500, 9999, 5 * 10**7, 2000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
