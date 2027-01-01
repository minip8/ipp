"""Regenerates tests.json deterministically from the Python reference solution, cross-checked with
exact fractions against every way to share the plants among the taps, neighbours or not."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(plants, taps):
    best = None

    def place(i, groups):
        nonlocal best
        if i == len(plants):
            cost = Fraction(0)
            for g in groups:
                mean = Fraction(sum(g), len(g))
                cost += sum((x - mean) ** 2 for x in g)
            if best is None or cost < best: best = cost
            return
        for g in groups:
            g.append(plants[i]); place(i + 1, groups); g.pop()
        if len(groups) < taps:
            groups.append([plants[i]]); place(i + 1, groups); groups.pop()

    place(0, [])
    return best


def check(plants, taps):
    got = mod.Solution().leastEffort(list(plants), taps)
    if len(plants) <= 8: assert abs(got - float(brute(plants, taps))) <= 1e-9 * max(1, got), (plants, taps)
    return got


def case(id, hidden, plants, taps, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leastEffort", "args": [plants, taps]}], "expected": [check(plants, taps)]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(21)
for _ in range(500):
    n = rng.randint(1, 7)
    check([rng.randint(0, rng.choice([5, 30, 10**4])) for _ in range(n)], rng.randint(1, n))
tests = [
    case("s1", False, [20, 4, 8, 22, 3], 2, "Taps at 5 and 21: 4 + 1 + 9 for the plants at 3, 4 and 8, and 1 + 1 for those at 20 and 22."),
    case("s2", False, [0, 7, 1], 1, "The tap goes to 8/3, between whole metres. The cost is 64/9 + 25/9 + 169/9 = 258/9."),
    case("s3", False, [9, 5, 9, 5, 9], 2, "One tap at 5 and one at 9 stand right next to every plant."),
    case("h-one", True, [10**4], 1),
    case("h-all-taps", True, [8, 1, 300, 77, 10**4, 0], 6),
    case("h-spare-taps", True, [6, 6, 6, 2], 3),
    case("h-widest-gap", True, [10, 0, 6, 3], 2),
    case("h-ends", True, [0, 10**4] * 50, 1),
    case("h-far-and-close", True, [9999, 10**4, 9998, 9996, 0, 1, 3], 3),
]
for i, (n, k, top) in enumerate([(7, 3, 40), (8, 4, 200), (8, 2, 10**4), (30, 5, 100), (60, 1, 10**4), (100, 99, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], k))
clusters = [rng.randint(300, 9700) for _ in range(12)]
tests.append(case("h-clusters", True, [rng.choice(clusters) + rng.randint(-250, 250) for _ in range(100)], 12))
tests.append(case("h-large", True, [rng.randint(0, 10**4) for _ in range(100)], 50))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
