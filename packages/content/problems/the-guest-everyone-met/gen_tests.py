"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible table with the days written out, and on larger cases against all pairs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def every_table(arrive, leave):
    days = [set(range(a, l + 1)) for a, l in zip(arrive, leave)]
    n = len(days); best = 0
    for table in range(1, 1 << n):
        who = [i for i in range(n) if table >> i & 1]
        if len(who) > best and any(all(days[i] & days[j] for j in who) for i in who): best = len(who)
    return best


def all_pairs(arrive, leave):
    stays = list(zip(arrive, leave))
    return max(sum(max(a, b) <= min(l, m) for b, m in stays) for a, l in stays)


def case(id, hidden, stays, explanation=None):
    arrive, leave = [s[0] for s in stays], [s[1] for s in stays]
    assert 1 <= len(stays) <= 10**5 and all(1 <= a <= l <= 10**9 for a, l in stays)
    got = mod.Solution().largestTable(list(arrive), list(leave))
    if len(stays) <= 8 and max(leave) <= 100: assert got == every_table(arrive, leave), (id, stays)
    if len(stays) <= 1000: assert got == all_pairs(arrive, leave), (id, stays)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestTable", "args": [arrive, leave]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, span, longest):
    stays = []
    for _ in range(n):
        a = rng.randint(1, span)
        stays.append((a, min(span, a + rng.randint(0, longest))))
    return stays


rng = random.Random(12)
for _ in range(1500):
    case("fuzz", True, rand(rng, rng.randint(1, 7), rng.choice([6, 15, 40]), rng.choice([1, 4, 12])))

top = 10**9
tests = [
    case("s1", False, [(1, 4), (3, 9), (9, 12), (6, 7), (11, 15)], "Guest 1 met guests 0, 2 and 3. Nobody met all four others."),
    case("s2", False, [(5, 6), (1, 2), (3, 4)], "No two guests have met, so the owner can invite only one of them."),
    case("s3", False, [(2, 30), (4, 5), (5, 8), (10, 10), (30, 31), (32, 40)],
         "Guest 0 met everybody except guest 5, who arrived two days after guest 0 had left."),
    case("h-one-guest", True, [(7, 7)]),
    case("h-same-stay", True, [(3, 8)] * 6),
    case("h-single-days", True, [(d, d) for d in [4, 2, 4, 9, 2, 4, 1]]),
    case("h-chain", True, [(d, d + 1) for d in range(1, 9)]),
    case("h-long-but-alone", True, [(1, 50)] + [(60, 61), (61, 62), (59, 60), (60, 60)]),
    case("h-inside-others", True, [(10, 11), (1, 20), (2, 19), (3, 18), (1, 5), (15, 30)]),
    case("h-extremes", True, [(1, 1), (top, top), (1, top), (2, top - 1), (top - 1, top)]),
]
for i, a in enumerate([(30, 100, 10), (200, 1000, 60), (1000, top, 10**7), (1000, 3000, 2900)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 13000, 9999, 400)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
