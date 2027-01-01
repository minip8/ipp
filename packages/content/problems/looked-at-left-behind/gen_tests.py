"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting the whole log again for every query, with exact fractions."""
import json, random, importlib.util, pathlib
from collections import Counter
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    out = []
    for i, (op, *args) in enumerate(calls):
        if op != "worst":
            out.append(None)
            continue
        group, day, k = args
        inside = {group}
        for name, *a in calls[:i]:  # parents are added before their children
            if name.startswith("add") and a[1] in inside: inside.add(a[0])
        looks = Counter(a[0] for name, *a in calls[:i] if name == "look" and a[1] == day and a[0] in inside)
        buys = Counter(a[0] for name, *a in calls[:i] if name == "buy" and a[1] == day)
        out.append(sorted(looks, key=lambda p: (Fraction(buys[p], looks[p]), -looks[p], p))[:k])
    return out


def valid(calls):
    departments, shelves, products = set(), set(), set()
    for op, *a in calls:
        assert 1 <= a[0] <= 10**9
        if op.startswith("add"):
            assert a[0] not in departments | shelves | products
            if op == "addProduct":
                assert a[1] in departments | shelves
                products.add(a[0])
            else:
                assert a[1] == 0 or a[1] in departments
                (shelves if a[1] else departments).add(a[0])
        else:
            assert a[0] in (departments | shelves if op == "worst" else products) and 1 <= a[1] <= 10**9
            if op == "worst": assert 1 <= a[2] <= 50
    return 1 <= len(calls) <= 10**4


def case(id, hidden, calls, explanation=None):
    assert valid(calls), id
    o = mod.ShopFloor()
    got = [getattr(o, op)(*args) for op, *args in calls]
    if len(calls) <= 1500: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": op, "args": args} for op, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


NAMES = {"g": "addGroup", "p": "addProduct", "l": "look", "b": "buy", "w": "worst"}

def ops(text):
    """"p 10 2, l 10 5 *3" is addProduct(10, 2) and three times look(10, 5)"""
    calls = []
    for part in text.split(","):
        part, _, times = part.partition("*")
        op, *args = part.split()
        calls += [(NAMES[op], *map(int, args))] * int(times or 1)
    return calls


def floor(rng, departments, shelves, products, top):
    """The calls that build a shop, its groups and its products."""
    ids = rng.sample(range(1, top), departments + shelves + products)
    deps, rest = ids[:departments], ids[departments:]
    groups = deps + rest[:shelves]
    calls = [("addGroup", d, 0) for d in deps] + [("addGroup", s, rng.choice(deps)) for s in rest[:shelves]]
    return calls + [("addProduct", p, rng.choice(groups)) for p in rest[shelves:]], groups, rest[shelves:]


def rand(rng, n, shape, days, weights, k, top=1000):
    calls, groups, products = floor(rng, *shape, top)
    for op in rng.choices(["look", "buy", "worst"], weights, k=n):
        day = rng.randint(1, days)
        calls.append((op, rng.choice(groups), day, rng.randint(1, k)) if op == "worst" else (op, rng.choice(products), day))
    return calls


rng = random.Random(59)
for _ in range(300):  # small logs against the brute force that are not written
    case("small", True, rand(rng, 40, (2, 2, 4), 2, (4, 2, 3), 4))

tests = [
    case("s1", False, ops("g 1 0, g 2 1, p 10 2, p 11 2, p 12 1, l 10 5 *2, b 10 5, l 11 5, b 11 5, l 12 5 *3, b 12 5, w 2 5 1, w 1 5 2, w 1 6 2"),
         "On day 5 the rates are 1/2 for product 10, 1/1 for 11 and 1/3 for 12. Product 12 is not on shelf 2. Day 6 has no looks."),
    case("s2", False, ops("g 1 0, p 7 1, p 5 1, p 6 1, l 5 1 *2, l 6 1 *2, l 7 1 *4, b 5 1, b 6 1, b 7 1 *2, w 1 1 3, w 1 1 9"),
         "All rates are 1/2. Product 7 has the most looks, and of the other two 5 is the smaller id. There are only three products to return."),
    case("s3", False, ops("g 3 0, p 4 3, p 8 3, b 4 2 *2, w 3 2 5, l 8 2, b 8 2, l 4 2, w 3 2 5, w 3 1 5"),
         "At first product 4 has buys but no look, so it is left out. After its look the rate is 2/1, which is higher than 1/1 for product 8."),
    case("h-empty", True, ops("g 1 0, w 1 1 1, g 2 1, w 2 1 1, p 3 2, w 1 1 50, w 2 1 50")),
    case("h-two-departments", True, ops("g 1 0, g 2 0, g 3 1, g 4 2, p 5 3, p 6 4, p 7 1, p 8 2, l 5 1, l 6 1, l 7 1, l 8 1, b 7 1, w 1 1 9, w 2 1 9, w 3 1 9, w 4 1 9")),
    case("h-late-shelf", True, ops("g 1 0, p 2 1, l 2 9 *2, w 1 9 2, g 3 1, p 4 3, l 4 9 *3, w 1 9 2, b 4 9, w 1 9 1, p 5 3, l 5 9, w 1 9 50")),
    case("h-close-rates", True, ops("g 1 0, p 2 1, p 3 1, p 4 1, l 2 1 *3, b 2 1, l 3 1 *100, b 3 1 *33, l 4 1 *99, b 4 1 *33, w 1 1 3, b 3 1, w 1 1 3")),
    case("h-days-apart", True, ops("g 1000000000 0, p 999999999 1000000000, p 1 1000000000, l 1 1000000000, b 1 1000000000, l 1 1, l 999999999 1 *2, b 999999999 1, l 999999999 1000000000, w 1000000000 1 2, w 1000000000 1000000000 2")),
]
shapes = [(60, (1, 2, 4), 1, (4, 2, 2), 3), (200, (2, 4, 12), 2, (4, 2, 2), 5), (400, (3, 6, 30), 3, (5, 2, 2), 8), (600, (1, 1, 8), 1, (3, 3, 1), 8), (500, (2, 5, 120), 4, (6, 1, 2), 50)]
for i, a in enumerate(shapes):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))

calls, groups, products = floor(rng, 1, 3, 1400, 10**4)
calls += [("look", p, 1) for p in products]
for i in range(1400):  # the whole department again and again, with a record now and then
    if i % 5 == 0: calls.append((rng.choice(["look", "buy"]), rng.choice(products), 1))
    calls.append(("worst", groups[0], 1, 2))
tests.append(case("h-large", True, calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
