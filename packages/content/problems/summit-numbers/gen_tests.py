"""Regenerates tests.json deterministically from the Python reference solution. Small bases are
cross-checked by building every number with up to five digits, larger ones by a sum over the middle digit."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
sol = mod.Summits()

def value(digits, base):
    n = 0
    for d in digits: n = n * base + d
    return n


def summits(base, length):
    """All summit numbers with up to `length` digits, built from their digits."""
    found = set()
    for k in range(1, length + 1):
        for ds in itertools.permutations(range(1, base), k):
            if all(ds[i] == max(ds[i - 1:i + 2]) for i in range(1, k - 1)): found.add(value(ds, base))
    return found


for base in range(2, 11):
    all_of_them = summits(base, 5 if base < 10 else 4)
    assert sol.count(base) == len(all_of_them), base
    assert {n for n in range(1, min(base ** 5, 10000)) if sol.isSummit(n, base)} == {n for n in all_of_them if n < 10000}, base
assert sol.count(10) == 249


def case(id, hidden, calls, explanation=None):
    got = [getattr(sol, name)(*args) for name, *args in calls]
    for (name, *args), answer in zip(calls, got):
        if name == "isSummit": assert 1 <= args[0] <= 10 ** 15, id
        if name == "count": assert answer == args[0] - 1 + sum(p - 1 + p - 1 + (p - 1) * (p - 2) for p in range(1, args[0])), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def checks(base, *numbers):
    return [("isSummit", n, base) for n in numbers]


def near(rng, base, n):
    """Numbers with three or four digits that often keep the rules or break just one."""
    out = []
    for _ in range(n):
        a, b, c = sorted(rng.randint(1, base - 1) for _ in range(3))
        ds = rng.choice([[a, c, b], [b, c, a], [a, b, c], [c, a, b], [a, c, 0], [b, c, c], [a, c, a], [a, b, c, a], [a, c, b, a], [b, c], [c, c], [c, 0]])
        if value(ds, base) <= 10 ** 15: out.append(("isSummit", value(ds, base), base))
    return out


rng = random.Random(345)
L = 200000
tests = [
    case("s1", False, checks(10, 275, 213, 755) + checks(16, 755) + [("count", 3)],
         "755 has a repeated digit in base 10, but in base 16 its digits are 2, 15 and 3. In base 3 only 1, 2, 12 and 21 qualify."),
    case("s2", False, checks(10, 7, 70, 77, 78, 87, 121, 132),
         "7, 78 and 87 have no inner digit and break no rule. 70 has a zero, 77 and 121 repeat a digit, and in 132 the 3 is larger than 1 and 2."),
    case("s3", False, [("count", 2), ("count", 4)],
         "Base 2 has only the number 1. Base 4 has 1, 2, 3, then 12, 13, 21, 23, 31, 32, then 132 and 231."),
    case("h-base-ten", True, [("count", 10)]),
    case("h-small-bases", True, [("count", b) for b in range(2, 41)]),
    case("h-zeros", True, checks(10, 10, 100, 102, 120, 190, 901, 1000, 10**15, 5)),
    case("h-four-and-more", True, checks(10, 1231, 1321, 1243, 2431, 1324, 1423, 13254, 15243, 123456789, 987654321)),
    case("h-slopes", True, checks(10, 123, 321, 129, 921, 192, 291, 918, 819, 989, 898, 998, 899)),
    case("h-binary", True, checks(2, 1, 2, 3, 4, 5, 7, 2**49, 2**49 - 1)),
    case("h-single-large-digit", True, checks(L, 1, L - 1, L, L + 1, L + 2, 2 * L + 1, L * L, L * L + L + 1)),
    case("h-long-numbers", True, checks(10, 10**15 - 1, 123456789123456, 918273645546372) + checks(L, 10**15, value([1, L - 1, 2], L), value([2, L - 1, 1], L), value([24999, L - 1, L - 1], L), value([24999, L - 1, L - 2], L))),
    case("h-all-below-400", True, checks(10, *range(100, 400))),
    case("h-base-seven", True, checks(7, *range(1, 344))),
]
for i, base in enumerate([5, 10, 16, 1000, 60000]):
    tests.append(case(f"h-near-{i}", True, near(rng, base, 150)))
tests.append(case("h-large-bases", True, [("count", b) for b in (1000, 1291, 50000, 99999, 100000, L - 1, L)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
