"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every subset of crates with every choice of bottom crate, and for middle sizes against a
table of the lightest tower of each height."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ws, ms):
    n, best = len(ws), 0
    total, stands = [0] * (1 << n), [True] + [False] * ((1 << n) - 1)
    for s in range(1, 1 << n):
        for i in range(n):
            if s >> i & 1:
                above = s ^ (1 << i)
                total[s] = total[above] + ws[i]
                if stands[above] and total[above] <= ms[i]: stands[s] = True
        if stands[s]: best = max(best, bin(s).count("1"))
    return best


def table(ws, ms):
    lightest = [0]
    for w, m in sorted(zip(ws, ms), key=lambda c: c[0] + c[1]):
        lightest.append(float("inf"))
        for k in range(len(lightest) - 2, -1, -1):
            if lightest[k] <= m: lightest[k + 1] = min(lightest[k + 1], lightest[k] + w)
        if lightest[-1] == float("inf"): lightest.pop()
    return len(lightest) - 1


def case(id, hidden, ws, ms, explanation=None):
    got = mod.Solution().mostCrates(list(ws), list(ms))
    if len(ws) <= 10: assert got == brute(ws, ms), id
    if len(ws) <= 1000: assert got == table(ws, ms), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostCrates", "args": [ws, ms]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, w, m):
    return [rng.randint(1, w) for _ in range(n)], [rng.randint(0, m) for _ in range(n)]


rng = random.Random(630)
for _ in range(1500):
    ws, ms = rand(rng, rng.randint(1, 7), rng.choice([3, 8, 20]), rng.choice([4, 15, 40]))
    assert mod.Solution().mostCrates(ws, ms) == brute(ws, ms) == table(ws, ms), (ws, ms)

B = 10**9
tests = [
    case("s1", False, [4, 2, 7, 3], [1, 3, 3, 9], "From top to bottom, crates 1, 2 and 3 carry 0, 2 and 9. Crate 3 carries exactly its limit. All four cannot stand, because whichever crate is at the bottom carries too much."),
    case("s2", False, [5, 1], [0, 10], "Crate 0 cannot carry anything, so it goes on top. Crate 1 carries its weight of 5."),
    case("s3", False, [6, 6, 6], [5, 0, 3], "No crate can carry another one, so the tower is a single crate."),
    case("h-one", True, [B], [0]),
    case("h-limit-order", True, [5, 1], [2, 3]),
    case("h-swap", True, [9, 2, 2, 2], [0, 8, 9, 10]),
    case("h-exact", True, [1, 2, 4, 8, 16, 32], [0, 1, 3, 7, 15, 31]),
    case("h-one-short", True, [1, 2, 4, 8, 16, 32], [0, 1, 2, 6, 14, 30]),
    case("h-huge", True, [B, B, B, B - 1, 1], [B, B, B, B, B]),
    case("h-equal", True, [3] * 40, [60] * 40),
]
for i, (n, w, m) in enumerate([(10, 9, 30), (60, 20, 300), (300, 100, 9000), (1000, B, B), (1000, 50, 20000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, w, m)))
tests.append(case("h-large-all", True, [1] * 8000, list(range(8000))[::-1]))
tests.append(case("h-large", True, *rand(rng, 11000, 99, 500000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
