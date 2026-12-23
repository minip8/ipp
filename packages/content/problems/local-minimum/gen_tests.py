"""Regenerates tests.json. Every array has exactly one local minimum, so the expected index is the
only correct answer: the judge compares it with the candidate's and has no "any of these" mode.
Also checks that the call limit rejects a linear scan on the larger arrays."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
rng = random.Random(3)


def case(id, hidden, nums, explanation=None):
    n = len(nums)
    assert len(set(nums)) == n and 1 <= n <= 10**5, id
    minima = [i for i in range(n)
              if (i == 0 or nums[i] < nums[i - 1]) and (i == n - 1 or nums[i] < nums[i + 1])]
    assert len(minima) == 1, (id, minima)
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "findLocalMinimum", "args": [nums]}], "expected": minima}
    if explanation: t["explanation"] = explanation
    return t


def one_min(n, k, lo=-10**9, hi=10**9):
    """Falls to index k, then rises; which values go left and right of k is random."""
    vals = sorted(rng.sample(range(lo, hi), n))
    rest = vals[1:]
    rng.shuffle(rest)
    return sorted(rest[:k], reverse=True) + [vals[0]] + sorted(rest[k:])


tests = [
    case("s-dip", False, [9, 6, 4, 7, 8], "nums[2] = 4 is smaller than its neighbours 6 and 7."),
    case("s-single", False, [5], "A single element is always a local minimum."),
    case("s-rising", False, [1, 2, 3, 4, 5, 6, 7, 8], "nums[0] = 1 is smaller than its only neighbour, 2."),
    case("h-two-up", True, [1, 2]),
    case("h-two-down", True, [2, 1]),
    case("h-decreasing", True, list(range(40, 0, -1))),
    case("h-steep-left", True, [100, 1, 2, 3, 4, 5, 6, 7]),
    case("h-steep-right", True, [7, 6, 5, 4, 3, 2, 1, 100]),
]
for i, (n, k) in enumerate([(3, 1), (5, 3), (10, 9), (17, 4), (64, 0), (100, 37), (200, 198),
                            (1000, 999), (1023, 511), (3000, 1)]):
    tests.append(case(f"h-one-min-{i}", True, one_min(n, k)))
# Large arrays: a linear scan or a walk downhill from either end blows the budget.
tests.append(case("h-large-min-at-end", True, one_min(16000, 15999, -10**5, 10**5)))
tests.append(case("h-large-min-in-middle", True, one_min(16000, 9876, -10**5, 10**5)))
budget = lambda n: 3 * n.bit_length() + 3
assert budget(16000) < 100 and budget(10**5) == 54
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
