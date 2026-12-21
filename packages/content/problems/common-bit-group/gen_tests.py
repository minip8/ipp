"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against brute force over subsets on tiny inputs."""
import json, random, importlib.util, pathlib
from functools import reduce

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(nums):
    n, best = len(nums), 0
    for mask in range(1, 1 << n):
        group = [nums[i] for i in range(n) if mask >> i & 1]
        if reduce(lambda a, b: a & b, group): best = max(best, len(group))
    return best


def case(id, hidden, nums, explanation=None):
    got = mod.Solution().largestGroup(list(nums))
    if len(nums) <= 12:
        assert got == brute(nums), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestGroup", "args": [nums]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(53)
tests = [
    case("s1", False, [16, 17, 71, 62, 12, 24, 14], "16, 17, 62 and 24 all have the bit worth 16."),
    case("s2", False, [8, 8], "Both share bit 8."),
    case("s3", False, [0, 0, 0], "Every element is 0: no group has a non-zero AND."),
    case("h-single", True, [5]),
    case("h-disjoint-bits", True, [1, 2, 4, 8, 16]),
    case("h-zero-and-one", True, [0, 1]),
    case("h-top-bit", True, [1 << 29, (1 << 29) + 1, 3, 1 << 29]),
    case("h-max", True, [10**9] * 7 + [1] * 6),
]
for i, n in enumerate([6, 10, 12]):
    tests.append(case(f"h-small-{i}", True, [rng.randint(0, 63) for _ in range(n)]))
for i, (n, hi) in enumerate([(100, 10**9), (2000, 1023), (12000, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, hi) for _ in range(n)]))
skew = [rng.randint(0, 10**9) & ~(1 << 20) for _ in range(12000)]
for i in rng.sample(range(12000), 9000): skew[i] |= 1 << 20
tests.append(case("h-large-one-bit-wins", True, skew))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
