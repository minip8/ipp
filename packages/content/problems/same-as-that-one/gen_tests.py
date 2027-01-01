"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against following every reference back to a name."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(menu, orders):
    names = []
    for order in orders:
        while order.startswith("="):
            order = orders[int(order[1:]) - 1]
        names.append(order)
    return [names.count(name) for name in menu]


def case(id, hidden, menu, orders, explanation=None):
    assert 1 <= len(menu) <= 100 and len(set(menu)) == len(menu) and 1 <= len(orders) <= 10**5, id
    assert all(1 <= len(m) <= 10 and m.isascii() and m.isalpha() and m.islower() for m in menu), id
    for i, order in enumerate(orders, 1):
        assert order in menu or (order == f"={int(order[1:])}" and 1 <= int(order[1:]) < i), id
    got = mod.Solution().countDrinks(list(menu), list(orders))
    assert sum(got) == len(orders), id
    if len(orders) <= 1000: assert got == brute(menu, orders), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countDrinks", "args": [menu, orders]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, menu, n, named, back):
    """Each order is a name with probability `named`, else points at most `back` orders back."""
    return [rng.choice(menu) if i == 1 or rng.random() < named else f"={rng.randint(max(1, i - back), i - 1)}"
            for i in range(1, n + 1)]


rng = random.Random(1202)
menu = ["tea", "cocoa", "latte"]
many = [a + b for a in "abcdefghij" for b in "klmnopqrst"]
tests = [
    case("s1", False, menu, ["latte", "=1", "tea", "=2"], "Orders 1, 2 and 4 are lattes, order 3 is a tea."),
    case("s2", False, ["mocha", "juice"], ["juice", "mocha", "=1", "=1", "=2"],
         "Orders 3 and 4 are the same as order 1, a juice. Order 5 is the same as order 2, a mocha."),
    case("s3", False, menu, ["cocoa", "cocoa", "tea"], "Every order is written as a name. Nobody had a latte."),
    case("h-one", True, ["a"], ["a"]),
    case("h-all-first", True, menu, ["tea"] + ["=1"] * 50),
    case("h-two-digits", True, menu, ["tea"] * 9 + ["latte", "cocoa", "=10", "=11", "=12", "=1"]),
    case("h-two-chains", True, menu, ["tea", "latte"] + [f"={i - 2}" for i in range(3, 300)]),
    case("h-full-menu", True, many, many + [f"={i}" for i in range(1, 101, 3)]),
]
for _ in range(1000):
    case("check", True, menu, rand(rng, menu, rng.randint(1, 15), rng.random(), rng.randint(1, 15)))
for i, (n, named, back) in enumerate([(30, 0.3, 30), (200, 0.1, 200), (1000, 0.05, 5), (1000, 0.5, 1000)]):
    tests.append(case(f"h-rand-{i}", True, menu, rand(rng, menu, n, named, back)))
tests.append(case("h-wide", True, many, rand(rng, many, 3000, 0.2, 3000)))
tests.append(case("h-chain", True, menu, ["cocoa"] + [f"={i}" for i in range(1, 15000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
