"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a minute-by-minute count."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(orders, busy, rate):
    pay = 0
    for m in range(max(o[3] for o in orders)):
        waits = sum(o[1] <= m < o[2] for o in orders)
        earns = waits or sum(o[0] <= m < o[3] for o in orders)
        pay += earns * rate * (2 if any(s <= m < e for s, e in busy) else 1)
    return pay


def case(id, hidden, orders, busy, rate, explanation=None):
    got = mod.Solution().totalPay([list(o) for o in orders], [list(b) for b in busy], rate)
    if max(o[3] for o in orders) <= 500 and len(orders) <= 100: assert got == brute(orders, busy, rate), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "totalPay", "args": [orders, busy, rate]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, k, span, longest):
    orders = []
    for _ in range(n):
        t = rng.randint(0, span - longest)
        orders.append(sorted(t + rng.randint(0, longest) for _ in range(4)))
    cuts = sorted(rng.sample(range(span + 1), 2 * k))
    return orders, [cuts[i:i + 2] for i in range(0, 2 * k, 2)]


rng = random.Random(7)
tests = [
    case("s1", False, [[0, 5, 10, 20], [2, 12, 12, 30]], [[25, 40]], 10, "20 + 60 + 50 + 200 + 50 + 100, as in the table."),
    case("s2", False, [[0, 3, 3, 10], [4, 6, 6, 8]], [], 30, "No waiting: ten minutes for order 0 and four for order 1."),
    case("s3", False, [[0, 2, 6, 8], [0, 4, 6, 8]], [[5, 7]], 1,
         "2 minutes of both orders (4), 2 waiting for order 0 only (2), 2 waiting for both of which one is busy (2 + 4), then both with one busy minute (4 + 2)."),
    case("h-nothing", True, [[5, 5, 5, 5]], [[0, 10]], 100),
    case("h-gap", True, [[0, 0, 5, 5], [100, 100, 105, 105]], [[5, 100]], 7),
    case("h-wait-blocks", True, [[0, 0, 0, 100], [10, 20, 90, 95]], [], 3),
    case("h-touching-busy", True, [[0, 1, 2, 30]], [[0, 10], [10, 20]], 5),
    case("h-big", True, [[0, 0, 0, 10**9]] * 100, [[0, 10**9]], 100),
]
for i, (n, k, span, longest) in enumerate([(3, 1, 30, 15), (10, 3, 100, 40), (40, 10, 300, 60), (100, 40, 500, 30), (100, 5, 500, 400)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, k, span, longest), rng.randint(1, 100)))
tests.append(case("h-large", True, *rand(rng, 5000, 3000, 10**9, 10**6), 30))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
