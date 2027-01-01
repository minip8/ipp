"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of reachable amounts (one bit per amount, in units of the common divisor)."""
import json, math, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(prices, voucher):
    unit = math.gcd(*prices) or 1
    most = voucher // unit
    if most > 2 * 10**8: return None
    keep, reach = (1 << (most + 1)) - 1, 1
    for p in prices:
        if p <= voucher: reach |= (reach << (p // unit)) & keep
    return (reach.bit_length() - 1) * unit


def every(prices, voucher):
    return max(t for m in range(1 << len(prices)) if (t := sum(p for i, p in enumerate(prices) if m >> i & 1)) <= voucher)


def case(id, hidden, prices, voucher, explanation=None):
    got = mod.Solution().mostSpent(list(prices), voucher)
    if len(prices) <= 12: assert got == every(prices, voucher), id
    else:
        want = brute(prices, voucher)
        assert want is not None and got == want, (id, got, want)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostSpent", "args": [prices, voucher]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(42)
near = lambda n, mid, spread, unit: [unit * (mid // unit + rng.randint(-spread, spread)) for _ in range(n)]
tests = [
    case("s1", False, [700, 450, 380, 900], 1300, "900 + 380 = 1280. No other set comes closer to 1300 without going over."),
    case("s2", False, [6, 5, 5], 10, "The two items for 5 use up the whole voucher."),
    case("s3", False, [250, 300], 200, "Both items cost more than the voucher, so you buy nothing."),
    case("h-none", True, [], 1000),
    case("h-zero", True, [1, 2, 3], 0),
    case("h-all-fit", True, [1000 * (10**4 + i) for i in range(36)], 10**9),
    case("h-overflow", True, [10**9] * 36, 10**9),
    case("h-powers", True, [2**i for i in range(29)], 2**27 + 12345),
    case("h-one-exact", True, [999, 1], 999),
    case("h-odd-count", True, [14, 22, 9, 31, 17], 60),
]
for i, (n, top, voucher) in enumerate([(8, 50, 120), (12, 10**9, 10**9), (12, 1000, 2500), (20, 5000, 31337)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(1, top) for _ in range(n)], voucher))
# The prices share a divisor that the voucher does not have, so no search can stop early at an exact hit.
tests.append(case("h-large-half", True, near(36, 55 * 10**6, 2 * 10**6, 7), 999999999))
tests.append(case("h-large-most-fit", True, near(36, 32 * 10**6, 10**6, 11), 10**9 - 1))
tests.append(case("h-large-mixed", True, [9 * rng.randint(1, 10**7) for _ in range(35)], 9 * 10**7 + 8))
tests.append(case("h-large-35", True, near(35, 50 * 10**6, 3 * 10**6, 6), 875000003))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [(t["calls"][0]["args"][1], t["expected"][0]) for t in tests])
