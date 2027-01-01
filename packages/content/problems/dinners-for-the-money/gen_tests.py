"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up every dinner for each question."""
import json, random, importlib.util, pathlib
from collections import Counter

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(prices, dinners, calls):
    prices, out = list(prices), []
    for name, *args in calls:
        if name == "setPrice":
            prices[args[0]] = args[1]
            out.append(None)
        else:
            out.append(sum(sum(prices[i] for i in d) <= args[0] for d in dinners))
    return out


def check(prices, dinners, calls):
    listed = Counter(i for d in dinners for i in d)
    assert 1 <= len(prices) <= 5000 and 1 <= len(dinners) <= 5000 and len(calls) <= 5000
    assert all(dinners) and sum(listed.values()) <= 10**4 and max(listed.values()) <= 20
    assert all(0 <= i < len(prices) for i in listed) and all(1 <= p <= 10**5 for p in prices)
    for name, *args in calls:
        if name == "setPrice": assert 0 <= args[0] < len(prices) and 1 <= args[1] <= 10**5
        else: assert name == "countWithin" and 0 <= args[0] <= 10**9


def run(prices, dinners, calls):
    o = mod.DinnerList(list(prices), [list(d) for d in dinners])
    return [getattr(o, name)(*args) for name, *args in calls]


def case(id, hidden, prices, dinners, calls, explanation=None):
    check(prices, dinners, calls)
    got = run(prices, dinners, calls)
    if len(dinners) * len(calls) <= 10**5: assert got == brute(prices, dinners, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [prices, dinners],
         "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, portions, calls, top, changes):
    """Budgets are mostly exact costs of a dinner, or one cent less."""
    prices = [rng.randint(1, top) for _ in range(n)]
    stock = [i for i in range(n) for _ in range(20)]
    rng.shuffle(stock)
    sizes = [1] * m
    for _ in range(min(portions, len(stock)) - m): sizes[rng.randrange(m)] += 1
    dinners = [[stock.pop() for _ in range(size)] for size in sizes]
    now, out = list(prices), []
    for _ in range(calls):
        if rng.random() < changes:
            i, p = rng.randrange(n), rng.randint(1, top)
            now[i] = p
            out.append(("setPrice", i, p))
        else:
            out.append(("countWithin", sum(now[i] for i in rng.choice(dinners)) - rng.randint(0, 1)))
    return prices, dinners, out


rng = random.Random(55)
for _ in range(300):  # cross-check only
    n = rng.randint(1, 6)
    m = rng.randint(1, 8)
    a = rand(rng, n, m, rng.randint(m, 20), 25, rng.choice([2, 5, 50]), 0.5)
    check(*a)
    assert run(*a) == brute(*a), a

S, C = "setPrice", "countWithin"
tests = [
    case("s1", False, [300, 120, 50], [[0, 1], [1, 2, 2], [2]], [(C, 220), (S, 2, 80), (C, 220), (C, 420)],
         "The dinners cost 420, 220 and 50 at first. The second one has two portions of ingredient 2, so the new price makes it 60 cents dearer: 420, 280 and 80."),
    case("s2", False, [10, 10], [[0], [1], [0, 1]], [(C, 10), (C, 9), (S, 0, 5), (C, 9), (C, 15), (S, 0, 10), (C, 19)],
         "A dinner that costs exactly the budget fits. Ingredient 0 goes down to 5, which makes the costs 5, 10 and 15, and then back to 10."),
    case("s3", False, [7, 1000], [[0], [0], [0, 0, 0]], [(C, 7), (S, 1, 1), (C, 7), (S, 0, 2), (C, 6)],
         "The first two dinners are the same and both count. No dinner uses ingredient 1, so its price changes nothing."),
    case("h-nothing-fits", True, [1, 1], [[0], [1]], [(C, 0), (C, 1), (S, 0, 10**5), (C, 10**5 - 1), (C, 10**5)]),
    case("h-same-price-again", True, [5, 6], [[0, 1], [1, 1], [0]], [(S, 0, 5), (C, 11), (S, 0, 6), (S, 0, 6), (C, 11), (C, 12)]),
    case("h-twenty-portions", True, [10**5, 3], [[0] * 20, [1]], [(C, 2 * 10**6 - 1), (C, 2 * 10**6), (S, 0, 1), (C, 19), (C, 20), (C, 10**9)]),
    case("h-only-changes", True, [4], [[0]], [(S, 0, p) for p in range(1, 9)]),
    case("h-equal-costs", True, [3] * 5, [[i % 5] for i in range(30)], [(C, 3), (S, 2, 4), (C, 3), (S, 4, 2), (C, 3), (C, 2), (S, 2, 3), (S, 4, 3), (C, 2), (C, 3)]),
    case("h-dear-dinner", True, [10**5] * 100, [list(range(100)) * 19, [0]], [(C, 189999999), (C, 190000000), (S, 99, 1), (C, 188100019), (C, 188100018)]),
]
for i, a in enumerate([(5, 20, 60, 60, 10, 0.5), (30, 40, 300, 200, 1000, 0.3), (100, 150, 600, 300, 10**5, 0.8), (40, 200, 700, 300, 20, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 800, 4500, 10**4, 1900, 999, 0.1)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
