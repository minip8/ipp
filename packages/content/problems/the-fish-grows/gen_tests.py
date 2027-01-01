"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every chain tried in exact fractions."""
import json, random, importlib.util, pathlib
from fractions import Fraction
from itertools import permutations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(growth):
    n = len(growth)
    exact = [[Fraction(str(x)) for x in row] for row in growth]
    top = Fraction(0)
    for k in range(2, n + 1):
        for chain in permutations(range(n), k):
            p = Fraction(1)
            for a, b in zip(chain, chain[1:]): p *= exact[a][b]
            top = max(top, p)
    return float(top)


def case(id, hidden, growth, explanation=None, want=None):
    for i, row in enumerate(growth): assert row[i] == 1 and len(row) == len(growth)
    got = mod.Solution().largestGrowth([list(r) for r in growth])
    if len(growth) <= 7: want = brute(growth)
    if want is not None: assert abs(got - want) <= 1e-9 * want, (id, got, want)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestGrowth", "args": [growth]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lo, hi):
    """Entries between lo and hi hundredths."""
    return [[1 if i == j else rng.randint(lo, hi) / 100 for j in range(n)] for i in range(n)]


def hidden_chain(rng, n, used, big, small):
    """One chain of `used` members with factor `big`; everything else is `small`."""
    order = rng.sample(range(n), used)
    g = [[1 if i == j else small for j in range(n)] for i in range(n)]
    for a, b in zip(order, order[1:]): g[a][b] = big
    return g


rng = random.Random(417)
for _ in range(150):
    case("check", True, rand(rng, rng.randint(2, 5), *rng.choice([(1, 99), (1, 300), (50, 150), (1, 10000)])))
tests = [
    case("s1", False, [[1, 3, 0.5, 2], [0.2, 1, 0.5, 0.9], [2, 1.5, 1, 0.1], [0.5, 2.5, 0.8, 1]],
         "The chain 2, 0, 3, 1 gives 2 * 2 * 2.5 = 10."),
    case("s2", False, [[1, 0.5, 0.25], [0.4, 1, 0.8], [0.1, 0.6, 1]],
         "Everybody plays it down. The story has to be told once, so the best is member 1 telling member 2: 0.8."),
    case("s3", False, [[1, 4, 0.5], [3, 1, 0.5], [0.5, 0.5, 1]],
         "Member 0 tells member 1: 4. Member 1 cannot tell it back to member 0, and bringing in member 2 halves the fish."),
    case("h-two", True, [[1, 0.01], [0.02, 1]]),
    case("h-all-ones", True, [[1] * 5 for _ in range(5)]),
    case("h-largest-entry-misleads", True, [[1, 10, 0.01, 9], [0.01, 1, 0.01, 0.01], [0.01, 0.01, 1, 0.01], [0.01, 9, 8, 1]]),
]
for i, (n, lo, hi) in enumerate([(5, 1, 99), (6, 1, 250), (7, 20, 180), (7, 1, 10000)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, lo, hi)))
tests.append(case("h-chain-of-nine", True, hidden_chain(rng, 12, 9, 1.5, 0.5), want=1.5**8))
tests.append(case("h-chain-of-all", True, hidden_chain(rng, 14, 14, 1.25, 0.9), want=1.25**13))
tests.append(case("h-large-down", True, rand(rng, 14, 1, 99)))
tests.append(case("h-large-mixed", True, rand(rng, 14, 1, 200)))
tests.append(case("h-large-max", True, [[1 if i == j else 100 for j in range(14)] for i in range(14)], want=1e26))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
