"""Regenerates tests.json. Every expected value is "ok": the harness checks the candidate's answer
and probe count itself. Checks here that each array has distinct values and that the budget
rejects a linear scan on the larger arrays."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
rng = random.Random(3)


def case(id, hidden, nums, explanation=None):
    assert len(set(nums)) == len(nums) and 1 <= len(nums) <= 10**5, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "check", "args": [nums]}], "expected": ["ok"]}
    if explanation: t["explanation"] = explanation
    return t


def distinct(n, lo=-10**9, hi=10**9):
    return rng.sample(range(lo, hi), n)


def one_min(n, k, lo=-10**9, hi=10**9):
    vals = sorted(distinct(n, lo, hi))
    out = [0] * n
    out[k] = vals[0]
    rest = vals[1:]
    l, r = k, n - 1 - k
    left = sorted(rest[:l], reverse=True)  # decreasing towards k
    right = sorted(rest[l:])               # increasing away from k
    return left + [vals[0]] + right


tests = [
    case("s1", False, [9, 4, 7, 2, 5, 8, 6], "Indices 1, 3 and 6 are all local minima; any one is accepted."),
    case("s2", False, [5], "A single element is a local minimum."),
    case("s3", False, [1, 2, 3, 4, 5, 6, 7, 8], "Only index 0: it has no left neighbour."),
    case("h-two-up", True, [1, 2]),
    case("h-two-down", True, [2, 1]),
    case("h-decreasing", True, list(range(40, 0, -1))),
    case("h-zigzag", True, [(i % 2) * 1000 + i for i in range(101)]),
]
for i, (n, k) in enumerate([(3, 1), (10, 9), (64, 0), (100, 37), (1000, 999), (1023, 511)]):
    tests.append(case(f"h-one-min-{i}", True, one_min(n, k)))
for i, n in enumerate([5, 17, 200, 3000]):
    tests.append(case(f"h-rand-{i}", True, distinct(n)))
# Large arrays: a linear scan or a walk downhill from either end blows the budget.
tests.append(case("h-large-min-at-end", True, one_min(16000, 15999, -10**5, 10**5)))
tests.append(case("h-large-min-in-middle", True, one_min(16000, 9876, -10**5, 10**5)))
budget = lambda n: 3 * n.bit_length() + 3
assert budget(16000) < 100 and budget(10**5) == 54
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
