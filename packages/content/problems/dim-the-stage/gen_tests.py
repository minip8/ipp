"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a knapsack that tries every way to spread the presses over the lamps."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(lamps, presses):
    best = [0] * (presses + 1)  # best[p]: least light of the lamps so far with at most p presses
    for b in lamps:
        best = [min(best[p - k] + (b >> k) for k in range(p + 1)) for p in range(presses + 1)]
    return best[presses]


def case(id, hidden, lamps, presses, explanation=None):
    assert 1 <= len(lamps) <= 10**5 and all(0 <= b <= 10**9 for b in lamps) and 0 <= presses <= 10**5, id
    got = mod.Solution().leastLight(list(lamps), presses)
    if len(lamps) * presses**2 <= 10**6: assert got == brute(lamps, presses), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leastLight", "args": [lamps, presses]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(13)
for _ in range(500):
    lamps = [rng.randint(0, rng.choice([3, 20, 1000])) for _ in range(rng.randint(1, 6))]
    presses = rng.randint(0, 14)
    assert mod.Solution().leastLight(list(lamps), presses) == brute(lamps, presses), (lamps, presses)

tests = [
    case("s1", False, [7, 20, 3, 11], 4, "The lamps end at 3, 5, 3 and 5. No other way to use four presses leaves less than 16."),
    case("s2", False, [50, 6, 5], 3, "All three presses go to the first lamp: 50, 25, 12, 6. The sum is 6 + 6 + 5."),
    case("s3", False, [1, 2, 0], 9, "Lamp 0 needs one press to go out and lamp 1 needs two. The other presses change nothing."),
    case("h-none", True, [5, 9, 1], 0),
    case("h-single", True, [1000000000], 29),
    case("h-single-out", True, [1000000000], 30),
    case("h-dark", True, [0, 0, 0], 100000),
    case("h-odd", True, [9, 9, 9, 9], 6),
    case("h-powers", True, [2**k for k in range(30)], 60),
    case("h-sum-64-bit", True, [10**9] * 200, 7),
]
for i, (n, top, presses) in enumerate([(8, 30, 10), (40, 1000, 60), (200, 10**6, 70), (300, 15, 5000)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], presses))
tests.append(case("h-large", True, [rng.randint(5 * 10**8, 10**9) for _ in range(14000)], 10**5))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
