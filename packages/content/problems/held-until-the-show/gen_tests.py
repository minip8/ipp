"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against exact fractions and a scan of all sales and rules for each channel."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(channels, amounts, rule_channels, rules, fallback):
    held = 0
    for i, name in enumerate(channels):
        if name in channels[:i]: continue
        rate, cap = fallback
        for other, rule in zip(rule_channels, rules):
            if other == name: rate, cap = rule
        share = sum((Fraction(a * rate, 10000) for c, a in zip(channels, amounts) if c == name), Fraction(0))
        held += cap if share > cap else math.floor(share)
    return held


def case(id, hidden, sales, rules, fallback, explanation=None):
    args = [[c for c, _ in sales], [a for _, a in sales], [c for c, _ in rules], [r for _, r in rules], fallback]
    got = mod.Solution().heldBack(*json.loads(json.dumps(args)))
    if len(sales) <= 500: assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "heldBack", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def names(rng, n, longest):
    out = {}
    for _ in range(20 * n):
        if len(out) < n: out["".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(2, longest)))] = 1
    assert len(out) == n
    return list(out)


def rand(rng, n, known, unknown, amount, cap):
    pool = names(rng, known + unknown, 6)
    rule = lambda: [rng.choice([0, 1, 33, 250, 999, 10000, rng.randint(0, 10000)]), rng.randint(0, cap)]
    return [(rng.choice(pool), rng.randint(0, amount)) for _ in range(n)], [(c, rule()) for c in pool[:known]], rule()


rng = random.Random(15)
M = 10**9
tests = [
    case("s1", False, [("app", 30000), ("kiosk", 9999), ("app", 50000), ("phone", 20000)], [("app", [1000, 6000]), ("kiosk", [250, 5000])], [2000, 3000],
         "6000 for \"app\" (capped), 249 for \"kiosk\" (249.975 rounded down) and 3000 for \"phone\" (capped), as in the table."),
    case("s2", False, [("fax", 1000), ("post", 1000)], [], [5000, 400],
         "Both channels use the fallback rule: half of 1000 is 500, which is above the cap, so 400 is held back from each."),
    case("s3", False, [("web", 700), ("web", 300), ("desk", 500)], [("web", [1000, 100]), ("desk", [0, 900]), ("tour", [10000, 900])], [10000, 900],
         "\"web\" sold 1000 and 10% is 100, exactly the cap. The rate of \"desk\" is 0, so nothing is held back there. \"tour\" has no sales."),
    case("h-no-sales", True, [], [("app", [1000, 50])], [1000, 50]),
    case("h-zero-amount", True, [("app", 0), ("web", 0)], [("app", [10000, 50])], [10000, 50]),
    case("h-zero-cap", True, [("app", 10**6), ("web", 10**6)], [("app", [5000, 0])], [5000, 70]),
    case("h-full-rate", True, [("app", 123), ("web", 456)], [("app", [10000, 10**9])], [10000, 455]),
    case("h-round-total", True, [("app", 99)] * 101 + [("web", 33)] * 7, [("app", [100, 10**6])], [100, 10**6]),
    case("h-exact-cents", True, list(zip("abcdefgh", [100, 2900, 5700, 11500, 1000, 20000, 40, 10000])),
         [(c, [r, 10**9]) for c, r in zip("abcdefgh", [2900, 100, 100, 700, 5700, 3, 250, 1])], [0, 0]),
    case("h-below-one-cent", True, [("app", 9999), ("web", 10000)], [], [1, 10]),
    case("h-big", True, [("app", M)] * 400 + [("web", M)] * 60, [("app", [10000, M])], [7, M]),
]
for i, a in enumerate([(12, 2, 2, 1000, 300), (60, 6, 5, 5000, 4000), (300, 20, 30, 10**6, 10**6), (500, 3, 1, M, M), (400, 150, 150, M, M)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 3600, 2000, 2000, 10**6, 10**5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
