"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a sorted-list order book on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def book(orders):
    buys, sells = [], []  # lists of [price, amount]
    for price, amount, kind in orders:
        if kind == 0:
            sells.sort()
            while amount and sells and sells[0][0] <= price:
                t = min(amount, sells[0][1]); amount -= t; sells[0][1] -= t
                if not sells[0][1]: sells.pop(0)
            if amount: buys.append([price, amount])
        else:
            buys.sort(reverse=True)
            while amount and buys and buys[0][0] >= price:
                t = min(amount, buys[0][1]); amount -= t; buys[0][1] -= t
                if not buys[0][1]: buys.pop(0)
            if amount: sells.append([price, amount])
    return sum(a for _, a in buys + sells) % (10**9 + 7)


def case(id, hidden, orders, explanation=None):
    got = mod.Solution().backlogSize([list(o) for o in orders])
    if len(orders) <= 1500:
        assert got == book(orders), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "backlogSize", "args": [orders]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, mid, spread, amt):
    return [[max(1, mid + rng.randint(-spread, spread)), rng.randint(1, amt), rng.randint(0, 1)] for _ in range(n)]


rng = random.Random(97)
tests = [
    case("s1", False, [[10, 5, 0], [15, 2, 1], [25, 1, 1], [30, 4, 0]], "The buys at 30 take both resting sells; 5 + 1 buys remain."),
    case("s2", False, [[7, 1000000000, 1], [15, 3, 0], [5, 999999995, 0], [8, 1, 1]], "999999997 sells at 7, 999999995 buys at 5 and 1 sell at 8 remain: 1999999993 orders, which is 999999986 modulo 10^9 + 7."),
    case("s3", False, [[5, 3, 0], [5, 3, 1]], "Equal prices trade: the backlog is empty."),
    case("h-sell-hits-best-buy-first", True, [[10, 2, 0], [20, 2, 0], [15, 3, 1]]),
    case("h-buy-sweeps-levels", True, [[10, 1, 1], [11, 1, 1], [12, 1, 1], [13, 1, 1], [12, 10, 0]]),
    case("h-no-cross", True, [[10, 5, 0], [11, 5, 1], [9, 5, 0], [12, 5, 1]]),
    case("h-modulo", True, [[1, 10**9, 0]] * 10),
]
for i, (n, mid, sp, amt) in enumerate([(10, 50, 10, 5), (100, 1000, 100, 100), (1000, 10**6, 10**4, 10**9), (1500, 500, 20, 1000)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, mid, sp, amt)))
tests.append(case("h-large", True, rand(rng, 12000, 10**8, 10**6, 10**9)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
