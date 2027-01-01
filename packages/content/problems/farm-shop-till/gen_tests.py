"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that keeps every single unit and every scan."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self):
        self.price, self.units, self.sold = {}, [], []  # units: (product, cost) in delivery order
        self.basket = []  # one (product, price) per unit, a product's units all at its line's price

    def setPrice(self, p, price): self.price[p] = price
    def deliver(self, p, q, c): self.units += [(p, c)] * q

    def scan(self, p, q):
        if p not in self.price: return False
        at = next((price for name, price in self.basket if name == p), self.price[p])
        self.basket += [(p, at)] * q
        return True

    def putBack(self, p, q):
        if sum(name == p for name, _ in self.basket) < q: return False
        # Take the latest ones, so that the product's first unit keeps its place until all are gone.
        for _ in range(q):
            last = max(i for i, (name, _) in enumerate(self.basket) if name == p)
            self.basket.pop(last)
        return True

    def pay(self):
        left, sold = list(self.units), []
        for p, price in self.basket:
            i = next((i for i, u in enumerate(left) if u[0] == p), None)
            if i is None: return []
            sold.append((price, left.pop(i)[1]))
        if not sold: return []
        names = sorted({p for p, _ in self.basket}, key=[p for p, _ in self.basket].index)
        show = lambda c: str(c)[:-2].zfill(1) + "." + str(c).zfill(2)[-2:]
        lines = []
        for p in names:
            own = [price for name, price in self.basket if name == p]
            lines.append(f"{len(own)} x {p} @ {show(own[0])} = {show(sum(own))}")
        lines.append("total " + show(sum(price for _, price in self.basket)))
        self.units, self.basket = left, []
        self.sold += sold
        return lines

    def profit(self): return sum(price - cost for price, cost in self.sold)


def run(cls, ops):
    o = cls()
    return [getattr(o, m)(*a) for m, *a in ops]


def case(id, hidden, ops, explanation=None):
    got = run(mod.ShopTill, ops)
    if sum(op[2] for op in ops if op[0] in ("deliver", "scan")) <= 3000: assert got == run(Model, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


GOODS = ["honey", "candle", "apple", "jam", "egg", "cheese", "leek", "cider"]


def rand(rng, n, goods, most, top):
    names, ops = GOODS[:goods], []
    for _ in range(n):
        p, q = rng.choice(names), rng.randint(1, most)
        ops.append(rng.choice([
            ["setPrice", p, rng.randint(1, top)], ["deliver", p, 2 * q, rng.randint(0, top)], ["deliver", p, q, rng.randint(0, top)],
            ["scan", p, q], ["scan", p, q], ["putBack", p, rng.randint(1, most)], ["pay"], ["pay"], ["profit"]]))
    return ops + [["pay"], ["profit"]]


rng = random.Random(587)
M = 10**6
many = [["setPrice", "honey", M], ["setPrice", "jam", 99999]]
for i in range(500):
    many += [["deliver", "honey", M, rng.randint(0, M)], ["deliver", "jam", rng.randint(1, 50), rng.randint(0, 200)]]
for i in range(420):
    many += [["scan", "honey", rng.randint(M // 2, M)], ["scan", "jam", rng.randint(1, 20)], ["pay"]]
many.append(["profit"])

tests = [
    case("s1", False, [["setPrice", "honey", 450], ["setPrice", "candle", 1200], ["deliver", "honey", 2, 200], ["deliver", "honey", 5, 300],
                       ["scan", "honey", 3], ["scan", "candle", 1], ["pay"], ["putBack", "candle", 1], ["setPrice", "honey", 500], ["pay"], ["profit"]],
         "The first payment fails for lack of candles and the basket stays. The honey line was opened at 4.50, so the new price does not apply to it. The three jars cost the shop 200 + 200 + 300, which leaves 1350 - 700 = 650."),
    case("s2", False, [["scan", "egg", 6], ["setPrice", "egg", 35], ["scan", "egg", 6], ["setPrice", "jam", 305], ["scan", "jam", 1], ["setPrice", "egg", 40],
                       ["putBack", "egg", 7], ["putBack", "egg", 6], ["scan", "egg", 2], ["deliver", "egg", 12, 20], ["deliver", "jam", 1, 310], ["pay"], ["profit"]],
         "The first scan fails because eggs have no price yet, and putting back 7 of 6 eggs fails. Putting back all 6 removes the line, so the next scan opens a new one behind the jam, at 0.40. Eggs earn 2 * 20 and the jam loses 5."),
    case("s3", False, [["pay"], ["profit"], ["deliver", "apple", 3, 10], ["setPrice", "apple", 25], ["scan", "apple", 2], ["pay"], ["scan", "apple", 2], ["pay"], ["profit"],
                       ["deliver", "apple", 1, 30], ["pay"], ["profit"]],
         "An empty basket cannot be paid for. The second customer wants 2 apples when 1 is left, and can pay after the next delivery: one of their apples cost 10 and the other 30. Profit is 30 + 10."),
    case("h-short-last-line", True, [["setPrice", "jam", 300], ["setPrice", "egg", 30], ["deliver", "jam", 4, 100], ["deliver", "egg", 1, 10], ["scan", "jam", 4],
                                     ["scan", "egg", 2], ["pay"], ["pay"], ["profit"], ["putBack", "egg", 1], ["pay"], ["profit"], ["scan", "jam", 1], ["pay"]]),
    case("h-join-keeps-price", True, [["setPrice", "cider", 700], ["deliver", "cider", 9, 650], ["scan", "cider", 1], ["setPrice", "cider", 600], ["scan", "cider", 2],
                                      ["putBack", "cider", 2], ["scan", "cider", 3], ["pay"], ["scan", "cider", 1], ["pay"], ["profit"]]),
    case("h-stock-without-price", True, [["deliver", "leek", 5, 1], ["scan", "leek", 1], ["pay"], ["putBack", "leek", 1], ["setPrice", "leek", 1], ["scan", "leek", 5], ["pay"], ["profit"]]),
    case("h-small-amounts", True, [["setPrice", "egg", 5], ["setPrice", "leek", 100], ["setPrice", "jam", 1010], ["deliver", "egg", 30, 0], ["deliver", "leek", 30, 0], ["deliver", "jam", 30, 0],
                                   ["scan", "egg", 1], ["pay"], ["scan", "leek", 1], ["scan", "egg", 1], ["pay"], ["scan", "jam", 10], ["pay"], ["profit"]]),
    case("h-exact-lot", True, [["setPrice", "egg", 50], ["deliver", "egg", 3, 10], ["deliver", "egg", 3, 90], ["scan", "egg", 3], ["pay"], ["profit"], ["scan", "egg", 3], ["pay"], ["profit"], ["scan", "egg", 1], ["pay"]]),
    case("h-loss", True, [["setPrice", "cheese", 1], ["deliver", "cheese", M, M], ["scan", "cheese", M], ["pay"], ["profit"]]),
    case("h-huge-line", True, [["setPrice", "cheese", M]] + [["deliver", "cheese", M, 1]] * 20 + [["scan", "cheese", M]] * 20 + [["pay"], ["profit"]]),
]
for i, a in enumerate([(40, 2, 3, 20), (120, 2, 4, 500), (200, 3, 5, 120), (300, 5, 4, 1000), (400, 8, 3, 99999)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, many))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", sum(len(x) > 1 for t in tests for x in t["expected"] if isinstance(x, list)), "receipts")
