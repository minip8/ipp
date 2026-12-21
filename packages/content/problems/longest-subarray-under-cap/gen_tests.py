"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against brute force on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(nums, k):
    best = 0
    for i in range(len(nums)):
        s = 0
        for j in range(i, len(nums)):
            s += nums[j]
            if s <= k: best = max(best, j - i + 1)
    return best


def case(id, hidden, nums, k, explanation=None):
    got = mod.Solution().longestUnderCap(list(nums), k)
    if len(nums) <= 1500:
        assert got == brute(nums, k), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestUnderCap", "args": [nums, k]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(29)
tests = [
    case("s1", False, [3, -2, 5, 1, -4, 2], 2, "[-2, 5, 1, -4, 2] sums to exactly 2; the whole array sums to 5."),
    case("s2", False, [1, 2, 3], 0, "Every element is positive and k = 0: nothing fits."),
    case("s3", False, [4, -10, 4, 4], 1, "The whole array sums to 2 > 1, but [4, -10, 4] sums to -2."),
    case("h-two-pointer-trap", True, [5, -6, 5, 5, -6, 5], 4),
    case("h-all-negative", True, [-1, -2, -3], -4),
    case("h-negative-k-none", True, [1, 1, 1], -1),
    case("h-single-fits", True, [7], 7),
    case("h-big-values", True, [10**9] * 5 + [-10**9] * 5, 10**9),
    case("h-huge-k", True, [10**9] * 50, 10**14),
    case("h-huge-negative-k", True, [-10**9] * 50, -10**14),
]
for i, (n, lo, hi, k) in enumerate([(8, -5, 5, 2), (50, -10, 10, 0), (300, -100, 120, 50), (1500, -10**9, 10**9, 10**9), (1500, -5, 6, -3)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(lo, hi) for _ in range(n)], k))
tests.append(case("h-large", True, [rng.randint(-10**9, 10**9) for _ in range(20000)], 10**10))
tests.append(case("h-large-drift", True, [rng.randint(-1000, 1100) for _ in range(20000)], 5000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
