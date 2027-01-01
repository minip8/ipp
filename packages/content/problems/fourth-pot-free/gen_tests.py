"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a quote that handles the pots one by one and rounds with decimals."""
import json, random, importlib.util, pathlib
from decimal import Decimal, ROUND_HALF_UP

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(plants, prices, offer, percent, cart):
    if any(name not in plants for name in cart): return []
    paid, free = [], []
    for i, name in enumerate(cart):
        at = plants.index(name)
        nth = cart[:i + 1].count(name)
        (free if offer[at] and nth % 4 == 0 else paid).append(prices[at])
    rate = Decimal(percent) / 100
    if sum(paid) > 8000: rate += Decimal(percent) / 100
    elif len(cart) > 12: rate += Decimal(percent) / 100
    off = int((sum(paid) * rate).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    return [sum(paid) + sum(free), sum(free), off, sum(paid) - off]


def case(id, hidden, plants, prices, offer, percent, carts, explanation=None):
    assert 1 <= len(plants) == len(prices) == len(offer) <= 10**4 and len(set(plants)) == len(plants)
    assert all(1 <= p <= 10**6 for p in prices) and 0 <= percent <= 50
    assert all(1 <= len(w) <= 10 and w.isascii() and w.isalpha() and w.islower() for w in plants + [w for c in carts for w in c])
    assert 1 <= len(carts) <= 10**4 and sum(map(len, carts)) <= 10**5
    stall = mod.PlantStall(list(plants), list(prices), list(offer), percent)
    got = [stall.quote(list(c)) for c in carts]
    for c, g in zip(carts, got):
        if len(c) <= 200: assert g == brute(plants, prices, offer, percent, c), (id, c, g)
    t = {"id": id, "hidden": hidden, "ctorArgs": [plants, prices, offer, percent], "calls": [{"method": "quote", "args": [c]} for c in carts], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def name(i):
    s = ""
    for _ in range(3): s = chr(97 + i % 26) + s; i //= 26
    return s


def rand(rng, kinds, top, quotes, pots, percent, unknown=0.0):
    plants = [name(i) for i in rng.sample(range(26**3), kinds)]
    carts = []
    for _ in range(quotes):
        few = rng.sample(plants, rng.randint(1, min(kinds, max(1, pots // 3))))
        cart = [rng.choice(few) for _ in range(rng.randint(0, pots))]
        if rng.random() < unknown: cart.insert(rng.randint(0, len(cart)), "unknown")
        carts.append(cart)
    return plants, [rng.randint(1, top) for _ in plants], [rng.random() < 0.6 for _ in plants], percent, carts


rng = random.Random(41)
for _ in range(1500):
    case("fuzz", True, *rand(rng, rng.randint(1, 5), rng.choice([20, 900, 3000]), 3, rng.choice([6, 16, 30]), rng.randint(0, 50), 0.1))

T = (["fern", "olive"], [450, 2900], [True, False], 5)
tests = [
    case("s1", False, *T, [["fern"], ["fern", "fern", "olive", "fern", "fern", "fern"], ["olive"] * 4, ["fern", "rose"]],
         "The third cart costs 11600, which is more than 8000, so it gets 10% off. The stall does not sell roses, so the last cart has no quote."),
    case("s2", False, ["moss", "ivy"], [100, 200], [True, True], 10, [["moss", "ivy"] * 3, ["moss"] * 12, ["moss"] * 13],
         "Three pots of each plant are no group of four. Twelve pots have three free ones and get 10% off 900. Thirteen pots are more than 12, so they get 20% off 1000."),
    case("s3", False, ["palm", "herb"], [2500, 500], [True, False], 3, [["palm"] * 4, ["palm"] * 4 + ["herb"], ["palm"] * 4 + ["herb"] * 2],
         "With one palm free the subtotals are 7500, 8000 and 8500. Only the last one is more than 8000, so only there is the percentage 6."),
    case("h-empty-cart", True, *T, [[], ["fern"], []]),
    case("h-half-cents", True, ["a", "b", "c", "d"], [10, 30, 50, 49], [False] * 4, 5, [["a"], ["b"], ["c"], ["d"], ["a", "c"], ["a", "b", "c", "d"]]),
    case("h-both-reasons", True, *T, [["olive"] * 13, ["fern"] * 16, ["fern"] * 17, ["olive"] * 2 + ["fern"] * 10]),
    case("h-edge-8000", True, ["a", "b", "c"], [8000, 1, 4000], [False, True, False], 25, [["a"], ["a", "b"], ["c", "c"], ["c", "b", "c"], ["b"] * 12, ["b"] * 13]),
    case("h-no-percent", True, ["a", "b"], [5000, 7], [True, True], 0, [["a"] * 9, ["b"] * 4, ["b"] * 15]),
    case("h-all-off", True, ["a", "b"], [5000, 7], [True, False], 50, [["a"] * 8, ["a"], ["b"], ["b"] * 13]),
    case("h-unknown", True, *T, [["ferns"], ["fer"], ["fern"] * 8 + ["x"], ["x"] + ["fern"] * 8, ["fern"] * 8]),
    case("h-dear", True, ["g", "s"], [10**6, 10**6 - 1], [False, True], 49, [["g"] * 3000, ["g", "s"] * 1500]),
]
for i, a in enumerate([(3, 900, 30, 14, 15, 0.1), (8, 2500, 60, 25, 7, 0.1), (40, 400, 60, 40, 33, 0.05)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-many-quotes", True, *rand(rng, 1500, 3000, 450, 12, 12, 0.02)))
plants, prices, offer, percent, _ = rand(rng, 3000, 10**6, 1, 1, 9)
tests.append(case("h-large-cart", True, plants, prices, offer, percent, [[rng.choice(plants) for _ in range(5500)]]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
