"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the product of the written-out lists, or of all pairs of runs when those are too long."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(power, price):
    a, b = ([v for v, n in runs for _ in range(n)] for runs in (power, price))
    assert len(a) == len(b)
    return sum(x * y for x, y in zip(a, b))


def pairs(power, price):
    def spans(runs):
        out, t = [], 0
        for v, n in runs: out.append((v, t, t + n)); t += n
        return out
    a, b = spans(power), spans(price)
    assert a[-1][2] == b[-1][2]
    return sum(x * y * max(0, min(e, f) - max(s, t)) for x, s, e in a for y, t, f in b)


def case(id, hidden, power, price, explanation=None):
    got = mod.Solution().totalCost([list(r) for r in power], [list(r) for r in price])
    seconds = sum(n for _, n in power)
    if seconds <= 10**5: assert got == brute(power, price), id
    if len(power) * len(price) <= 10**6: assert got == pairs(power, price), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "totalCost", "args": [power, price]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def runs(rng, k, seconds, top):
    cuts = [0] + sorted(rng.sample(range(1, seconds), k - 1)) + [seconds]
    return [[rng.randint(-top, top), b - a] for a, b in zip(cuts, cuts[1:])]


rng = random.Random(396)
B = 10**9
tests = [
    case("s1", False, [[5, 3], [2, 4]], [[10, 2], [-1, 3], [4, 2]],
         "50 + 50 - 5 - 2 - 2 + 8 + 8, as in the table."),
    case("s2", False, [[3, 2], [7, 2]], [[1, 2], [0, 1], [-2, 1]],
         "3 in each of the first two seconds, then nothing while the price is 0, then 7 * -2 in the last second."),
    case("s3", False, [[-4, 1000000000]], [[-6, 1000000000]], "Feeding in 4 at a price of -6 costs 24 in every one of the 10^9 seconds."),
    case("h-one-second", True, [[9, 1]], [[-9, 1]]),
    case("h-same-cuts", True, [[1, 5], [2, 6], [3, 7]], [[4, 5], [5, 6], [6, 7]]),
    case("h-equal-neighbours", True, [[2, 3], [2, 3], [2, 1]], [[5, 1], [5, 5], [5, 1]]),
    case("h-all-zero", True, [[0, 10], [0, 20]], [[1000, 29], [-1000, 1]]),
    case("h-one-against-many", True, [[7, 60]], [[i - 30, 1] for i in range(60)]),
    case("h-many-against-one", True, [[i % 5 - 1, 1 + i % 3] for i in range(60)], [[11, 120]]),
    case("h-short-steps", True, [[i, 2] for i in range(40)], [[1, 1]] + [[i, 2] for i in range(39)] + [[3, 1]]),
    case("h-most", True, [[1000, B]], [[1000, B - 1], [1000, 1]]),
    case("h-least", True, [[-1000, 1], [-1000, B - 1]], [[1000, B]]),
    case("h-cancels", True, [[1000, B // 2], [-1000, B // 2]], [[1000, B]]),
]
for i, (k, l, seconds, top) in enumerate([(4, 6, 15, 5), (60, 9, 200, 20), (150, 150, 300, 1000), (300, 200, 90000, 1000), (20, 900, B, 1000)]):
    tests.append(case(f"h-rand-{i}", True, runs(rng, k, seconds, top), runs(rng, l, seconds, top)))
tests.append(case("h-large", True, runs(rng, 5500, B, 1000), runs(rng, 5500, B, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
