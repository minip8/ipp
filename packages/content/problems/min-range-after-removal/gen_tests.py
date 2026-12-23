"""Regenerates tests.json deterministically from the Python reference solution."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(nums, k):
    return min(max(r) - min(r) for r in (nums[:i] + nums[i + k:] for i in range(len(nums) - k + 1)))


def case(id, hidden, nums, k, explanation=None):
    got = mod.Solution().minRangeAfterRemoval(list(nums), k)
    if len(nums) <= 2000:
        assert got == brute(nums, k), (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "minRangeAfterRemoval", "args": [nums, k]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(7)
tests = [
    case("s1", False, [3, 9, 1, 4, 5], 2, "Removing [9, 1] leaves [3, 4, 5]."),
    case("s2", False, [5, 1, 2, 3, 10], 1, "Remove either end: removing 10 leaves range 5 - 1 = 4."),
    case("s3", False, [7, 7, 7], 2, "One 7 is left, and its range is 7 - 7 = 0."),
    case("h-remove-prefix", True, [100, 1, 2, 3], 1),
    case("h-remove-suffix", True, [1, 2, 3, 100], 1),
    case("h-leave-one", True, [4, 8, 15, 16, 23], 4),
    case("h-two-elements", True, [1, 1000000000], 1),
    case("h-extremes-apart", True, [1, 50, 50, 50, 1000000000], 1),
    case("h-block-must-take-both", True, [10, 1, 20, 1000, 12, 11], 3),
]
for i, (n, hi) in enumerate([(6, 10), (8, 5), (12, 100), (30, 1000), (200, 10**9), (1000, 10**9)]):
    nums = [rng.randint(1, hi) for _ in range(n)]
    tests.append(case(f"h-rand-{i}", True, nums, rng.randint(1, n - 1)))
n = 15000
nums = [rng.randint(1, 10**9) for _ in range(n)]
tests.append(case("h-large-small-k", True, nums, 3))
nums = sorted(rng.randint(1, 10**9) for _ in range(n))
tests.append(case("h-large-sorted", True, nums, 7500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
