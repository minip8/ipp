"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every way to spread the presses (tiny cases) and against trying every score (small ones)."""
import functools, itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def every_way(counters, k, presses):
    best = 0
    for added in itertools.product(range(presses + 1), repeat=len(counters)):
        if sum(added) <= presses:
            shown = [c + a for c, a in zip(counters, added)]
            best = max(best, max(functools.reduce(int.__and__, pick) for pick in itertools.combinations(shown, k)))
    return best


def every_score(counters, k, presses):
    for score in range(max(counters) + presses, 0, -1):
        costs = sorted(next((x - c for x in range(c, c + presses + 1) if x & score == score), presses + 1) for c in counters)
        if sum(costs[:k]) <= presses: return score
    return 0


def case(id, hidden, counters, k, presses, explanation=None):
    assert 1 <= k <= len(counters) <= 2 * 10**4 and 0 <= presses <= 10**9 and all(0 <= c <= 10**9 for c in counters), id
    got = mod.Solution().bestDisplay(list(counters), k, presses)
    assert got < 2**31
    if (presses + 1) ** len(counters) <= 20000: assert got == every_way(counters, k, presses), id
    if len(counters) * (max(counters) + presses) * (presses + 1) <= 10**6: assert got == every_score(counters, k, presses), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestDisplay", "args": [counters, k, presses]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(93)
for _ in range(1500):
    n = rng.randint(1, 4)
    args = [rng.randint(0, 17) for _ in range(n)], rng.randint(1, n), rng.randint(0, 5)
    assert mod.Solution().bestDisplay(*args) == every_way(*args) == every_score(*args), args

tests = [
    case("s1", False, [9, 4, 13, 6], 2, 3, "9 raised to 12, together with 13. The next score, 13, needs four presses on the 9."),
    case("s2", False, [7, 7, 8], 2, 0, "No presses: 7 and 7 share three lit lamps, while 7 and 8 share none."),
    case("s3", False, [5, 11, 3, 6, 1], 3, 5, "The 5 and the 6 raised to 8 use all five presses, and the lamp for 8 is lit on both and on the 11. Any higher score needs that lamp and one more on all three."),
    case("h-zero", True, [0, 0, 0], 2, 0),
    case("h-one-counter", True, [6], 1, 10),
    case("h-disjoint", True, [1, 2, 4, 8, 16], 2, 0),
    case("h-past-the-largest", True, [1000, 1015, 1020, 3], 3, 41),
    case("h-max", True, [10**9, 999999999, 5], 1, 10**9),
    case("h-far-away", True, [0] * 8, 8, 10**9),
    case("h-not-the-cheapest-first", True, [8, 8, 8, 12, 12, 9], 2, 2),
]
for i, (n, k, most, presses) in enumerate([(8, 3, 60, 12), (20, 7, 100, 60), (40, 35, 120, 100), (300, 120, 10**6, 10**7), (1000, 1000, 10**9, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, most) for _ in range(n)], k, presses))
tests.append(case("h-large", True, [rng.randint(0, 10**9) for _ in range(13000)], 4000, 10**9))
tests.append(case("h-large-close", True, [2**20 - rng.randint(1, 3000) for _ in range(4000)], 2500, 1500000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
