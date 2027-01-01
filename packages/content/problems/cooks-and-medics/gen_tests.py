"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible crew, and on larger cases against a table over both counts."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def every_crew(fees, skills):
    n = len(fees); best = [-1] * n
    for crew in range(1, 1 << n):
        who = [i for i in range(n) if crew >> i & 1]
        ready = min(sum(skills[i] in "CB" for i in who), sum(skills[i] in "MB" for i in who))
        fee = sum(fees[i] for i in who)
        for k in range(ready):
            if best[k] < 0 or fee < best[k]: best[k] = fee
    return best


def table(fees, skills):
    """cost[c][m]: smallest fee with exactly c members who cook and m who treat."""
    n = len(fees); inf = float("inf")
    cost = [[inf] * (n + 1) for _ in range(n + 1)]; cost[0][0] = 0
    for fee, s in zip(fees, skills):
        dc, dm = s in "CB", s in "MB"
        if not dc and not dm: continue
        for c in range(n, dc - 1, -1):
            for m in range(n, dm - 1, -1):
                cost[c][m] = min(cost[c][m], cost[c - dc][m - dm] + fee)
    best = [min(min(row[k:]) for row in cost[k:]) for k in range(1, n + 1)]
    return [-1 if b == inf else b for b in best]


def case(id, hidden, fees, skills, explanation=None):
    assert 1 <= len(fees) == len(skills) <= 10**5 and set(skills) <= set("CMB-") and all(1 <= f <= 10**9 for f in fees)
    got = mod.Solution().cheapestCrews(list(fees), skills)
    assert len(got) == len(fees)
    if len(fees) <= 9: assert got == every_crew(fees, skills), (id, fees, skills)
    if len(fees) <= 40: assert got == table(fees, skills), (id, fees, skills)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "cheapestCrews", "args": [fees, skills]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top, kinds="CMB-"):
    return [rng.randint(1, top) for _ in range(n)], "".join(rng.choice(kinds) for _ in range(n))


rng = random.Random(77)
for _ in range(1200):
    case("fuzz", True, *rand(rng, rng.randint(1, 8), rng.choice([3, 10, 50]), rng.choice(["CMB-", "CMB", "CCMMB", "CM", "CB"])))

tests = [
    case("s1", False, [6, 8, 9, 1, 4, 12], "CMB-MB", "The crews are person 2 for size 1, persons 0, 2 and 4 for size 2, and persons 0, 2, 4 and 5 for size 3."),
    case("s2", False, [3, 2, 20, 5, 4], "CMBMC", "Size 1 needs 3 + 2. Size 2 needs both cooks and both medics, 14 in total, which is less than any crew with person 2. Size 3 needs everybody."),
    case("s3", False, [2, 1, 3], "CC-", "Nobody can treat the sick, so no crew is ready for any size."),
    case("h-one-both", True, [10**9], "B"),
    case("h-one-none", True, [1], "-"),
    case("h-all-both", True, [5, 3, 9, 3, 1], "BBBBB"),
    case("h-many-cooks", True, [9, 8, 7, 6, 5, 4, 3, 2, 50], "CCCCCCCCM"),
    case("h-equal-fees", True, [4, 2, 2, 4, 2, 2, 4, 2], "BCMBCMBC"),
    case("h-pair-order", True, [5, 1, 6, 2, 8, 7], "CCMMBB"),
]
for i, a in enumerate([(12, 30), (25, 100, "CMB"), (40, 50, "CCMMMB-"), (40, 10**9, "CMBB")]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-big-fees", True, [10**9 - i for i in range(1500)], "CMB" * 500))
tests.append(case("h-no-both", True, *rand(rng, 2000, 10**5, "CM")))
tests.append(case("h-large", True, *rand(rng, 14000, 99, "CCMMBBB-")))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
