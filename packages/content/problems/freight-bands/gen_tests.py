"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against charging the units one at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(country, order, tariff):
    units = []
    for line in order: units += [line.split()[0]] * int(line.split()[1])
    sent, touched, pay = {}, set(), 0
    for product in units:
        n = sent[product] = sent.get(product, 0) + 1
        hits = [i for i, t in enumerate(map(str.split, tariff))
                if t[:2] == [country, product] and int(t[2]) <= n and (t[3] == "*" or n <= int(t[3]))]
        assert len(hits) <= 1, "bands overlap"
        if not hits: return -1
        kind, cents = tariff[hits[0]].split()[4:]
        if kind == "each" or hits[0] not in touched: pay += int(cents)
        touched.add(hits[0])
    return pay


def case(id, hidden, country, order, tariff, explanation=None):
    got = mod.Solution().freight(country, list(order), list(tariff))
    if sum(int(line.split()[1]) for line in order) <= 2000 and len(tariff) <= 100: assert got == brute(country, order, tariff), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "freight", "args": [country, order, tariff]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def bands(rng, country, product, count, width, cents, gap=0.0, open_end=True):
    out, n = [], 1
    for i in range(count):
        if rng.random() < gap: n += rng.randint(1, width)
        last = n + rng.randint(0, width - 1)
        end = "*" if open_end and i == count - 1 else last
        out.append(f"{country} {product} {n} {end} {rng.choice(['each', 'once'])} {rng.randint(0, cents)}")
        n = last + 1
    return out


def rand(rng, countries, products, lines, count, width, most, gap=0.0, open_end=True, cents=5000):
    tariff = [b for c in countries for p in products for b in bands(rng, c, p, rng.randint(1, count), width, cents, gap, open_end)]
    rng.shuffle(tariff)
    return countries[0], [f"{rng.choice(products)} {rng.randint(1, most)}" for _ in range(lines)], tariff


rng = random.Random(61)
NAMES = ["kettle", "rug", "lamp", "Lamp", "desk", "vase"]
TARIFF = ["NO kettle 1 4 each 300", "NO kettle 5 10 once 900", "NO kettle 11 * each 150", "NO rug 1 * each 2000", "CH rug 1 * each 3500"]
many = ["".join(rng.choice("abcdefgh") for _ in range(5)) + x for x in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrst"]
tests = [
    case("s1", False, "NO", ["kettle 12", "rug 3"], TARIFF, "1200 + 900 + 300 for the kettles and 6000 for the rugs, as in the table."),
    case("s2", False, "PT", ["lamp 2", "vase 1", "lamp 3"], ["PT lamp 4 9 once 700", "PT vase 1 5 once 250", "PT lamp 1 3 each 100", "PT vase 6 * each 40"],
         "There are five lamps: three at 100 and then 700 once for the other two. The vase costs 250 once. 300 + 700 + 250 = 1250."),
    case("s3", False, "PT", ["desk 8", "rug 1"], ["PT rug 1 * each 10", "PT desk 1 5 each 100", "PT desk 7 * each 80"], "No band covers desk number 6, so the order cannot be shipped."),
    case("h-no-tariff", True, "NO", ["rug 1"], []),
    case("h-other-country-only", True, "no", ["rug 1"], TARIFF),
    case("h-gap-not-reached", True, "NO", ["rug 5"], ["NO rug 7 * each 1", "NO rug 1 5 each 11"]),
    case("h-beyond-the-end", True, "NO", ["rug 6"], ["NO rug 1 5 once 11"]),
    case("h-starts-late", True, "NO", ["rug 6"], ["NO rug 2 * each 11"]),
    case("h-edges", True, "NO", ["a 4", "b 5", "c 10", "d 11"], [f"NO {p} {b}" for p in "abcd" for b in ("11 * once 7", "1 4 once 1000", "5 10 each 30")]),
    case("h-free", True, "NO", ["rug 3", "Rug 2"], ["NO rug 1 * each 0", "NO Rug 1 1 once 0", "NO Rug 2 2 each 0"]),
    case("h-split-lines", True, "NO", ["rug 1"] * 30, ["NO rug 1 10 each 50", "NO rug 11 20 once 60", "NO rug 21 30 each 7"]),
    case("h-big-total", True, "NO", ["rug 1000000"] * 2000, ["NO rug 1 999999999 each 100000", "NO rug 1000000000 * each 99999"]),
]
for i, a in enumerate([(["NO", "CH"], NAMES, 5, 4, 5, 12), (["CH", "NO", "PT"], NAMES, 20, 6, 8, 10), (["PT", "P"], NAMES, 12, 8, 6, 30, 0.02), (["NO", "CH"], NAMES, 8, 5, 40, 20, 0, False)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, ["NO", "CH"], many, 2000, 70, 1000000, 10**6, cents=10**5)))
for _ in range(1500):
    case("check", True, *rand(rng, ["NO", "CH"], NAMES[:rng.randint(1, 4)], rng.randint(1, 6), 4, 5, 8, rng.choice([0, 0.1]), rng.random() < 0.8))
assert len(tests[-1]["calls"][0]["args"][2]) <= 5000
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
