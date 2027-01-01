"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain recursion over every path, without a memo."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(stocks, prices, funds, holdings, weights):
    def value(name, path):
        if name in stocks: return prices[stocks.index(name)]
        if name in path or name not in funds: return None
        i = funds.index(name)
        parts = [value(h, path + [name]) for h in holdings[i]]
        if None in parts: return None
        return sum(w * p for w, p in zip(weights[i], parts)) // 10000
    return [-1 if (v := value(f, [])) is None else v for f in funds]


def solve(args):
    return mod.Solution().fundValues(*json.loads(json.dumps(args)))


def case(id, hidden, stocks, funds, explanation=None, small=True):
    """stocks: {name: price}; funds: [(name, {holding: weight})]"""
    args = [list(stocks), list(stocks.values()), [f for f, _ in funds], [list(h) for _, h in funds], [list(h.values()) for _, h in funds]]
    assert all(sum(w) == 10000 and min(w) > 0 for w in args[4]), id
    got = solve(args)
    if small: assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fundValues", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def split(rng, names):
    cuts = sorted(rng.sample(range(1, 10000), len(names) - 1))
    return dict(zip(names, [b - a for a, b in zip([0] + cuts, cuts + [10000])]))


def layered(rng, layers, width, n_stocks, most, cycles=0, unknown=0, top=10**9):
    """Funds hold stocks and funds of deeper layers. Each cycle adds one holding from a fund back to one that holds it."""
    stocks = {f"S{i}": rng.randint(1, top) for i in range(n_stocks)}
    layer = [[f"F{d * width + k}" for k in range(width)] for d in range(layers)]
    held = {}
    for d in range(layers):
        for name in layer[d]:
            pool = list(stocks) if d == layers - 1 else layer[d + 1] * 2 + rng.choice(layer[d + 1:]) + rng.sample(list(stocks), min(3, n_stocks))
            names = list(dict.fromkeys(rng.choice(pool) for _ in range(rng.randint(1, most))))
            held[name] = names
    for _ in range(cycles):
        nesting = [f for f in held if any(h in held for h in held[f])]
        if not nesting: break
        outer = rng.choice(nesting)
        inner = rng.choice([h for h in held[outer] if h in held])
        if outer not in held[inner]: held[inner].append(outer)
    for i, name in enumerate(rng.sample(list(held), unknown)): held[name].append(f"X{i}")
    for names in held.values(): rng.shuffle(names)
    funds = [(name, split(rng, names)) for name, names in held.items()]
    rng.shuffle(funds)
    return stocks, funds


rng = random.Random(11)
for _ in range(3000):
    stocks, funds = layered(rng, rng.randint(2, 4), rng.randint(1, 3), rng.randint(1, 4), 3, rng.randint(0, 2), rng.randint(0, 1), 50)
    case("small", True, stocks, funds)

ladder = [(f"{side}{d}", {f"A{d + 1}": 5000, f"B{d + 1}": 5000} if d < 249 else {"LOW": 3333, "HIGH": 6667}) for d in range(250) for side in "AB"]
tests = [
    case("s1", False, {"OAK": 1000, "ELM": 2501, "ASH": 2506}, [("FOREST", {"GROVE": 9000, "ASH": 1000}), ("GROVE", {"OAK": 5000, "ELM": 5000})],
         "GROVE is worth 1750.5, rounded down to 1750. FOREST is 0.9 * 1750 + 0.1 * 2506 = 1825.6, rounded down to 1825."),
    case("s2", False, {"TIN": 300}, [("RED", {"BLUE": 4000, "TIN": 6000}), ("BLUE", {"RED": 10000}), ("PINK", {"TIN": 9000, "RED": 1000}), ("GREY", {"TIN": 10000})],
         "RED and BLUE hold each other, so neither has a value, and PINK holds RED. GREY is all TIN."),
    case("s3", False, {"RYE": 99, "OAT": 250}, [("BREAD", {"RYE": 7000, "CORN": 3000}), ("FEED", {"OAT": 2500, "RYE": 7500}), ("FARM", {"FEED": 5000, "OAT": 5000})],
         "CORN is not in either list, so BREAD has no value. FEED is 136.75, rounded down to 136, and FARM is (136 + 250) / 2 = 193."),
    case("h-single", True, {"A": 10**9}, [("B", {"A": 10000})]),
    case("h-zero", True, {"A": 1, "B": 2}, [("F", {"A": 9999, "G": 1}), ("G", {"A": 5000, "B": 5000}), ("H", {"F": 10000})]),
    case("h-itself", True, {"A": 7}, [("F", {"A": 5000, "F": 5000}), ("G", {"A": 1, "F": 9999}), ("H", {"A": 10000})]),
    case("h-shared", True, {"A": 101, "B": 333}, [("TOP", {"L": 3000, "R": 3000, "SUB": 4000}), ("L", {"SUB": 9000, "A": 1000}), ("R", {"SUB": 1000, "B": 9000}), ("SUB", {"A": 5000, "B": 5000})]),
    case("h-long-cycle", True, {"A": 5}, [(f"F{i}", {f"F{(i + 1) % 200}": 10000}) for i in range(200)] + [("OVER", {"F7": 1, "A": 9999}), ("OK", {"A": 10000})]),
    case("h-chain", True, {"A": 10**9, "B": 1}, [(f"F{i}", {f"F{i + 1}": 9990, "B": 10} if i < 299 else {"A": 10000}) for i in range(300)]),
    case("h-ladder", True, {"LOW": 999999937, "HIGH": 10**9}, ladder, small=False),
]
for i, args in enumerate([(3, 3, 3, 3), (4, 3, 5, 4, 1), (5, 4, 6, 3, 0, 2), (5, 5, 8, 4, 1, 1), (6, 6, 10, 3, 2, 1)]):
    tests.append(case(f"h-rand-{i}", True, *layered(rng, *args, top=10**6)))
tests.append(case("h-large", True, *layered(rng, 20, 150, 2000, 6), small=False))
tests.append(case("h-large-gaps", True, *layered(rng, 10, 100, 500, 4, 4, 8), small=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests: print(t["id"], len(t["expected"][0]), sum(v < 0 for v in t["expected"][0]))
