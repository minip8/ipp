"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the O(n^2) fixed-j method on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def slow(nums):
    n, best = len(nums), 0
    for j in range(1, n - 1):
        best = max(best, (max(nums[:j]) - nums[j]) * max(nums[j + 1:]))
    return best


def case(id, hidden, nums, explanation=None):
    got = mod.Solution().bestTripletValue(list(nums))
    if len(nums) <= 1500:
        assert got == slow(nums), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestTripletValue", "args": [nums]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(13)
tests = [
    case("s1", False, [12, 6, 1, 2, 7], "(12 - 1) · 7 = 77."),
    case("s2", False, [1, 10, 3, 4, 19], "(10 - 3) · 19 = 133."),
    case("s3", False, [1, 2, 3], "The only triplet gives (1 - 2) · 3 = -3, so the answer is 0."),
    case("h-increasing", True, list(range(1, 50))),
    case("h-equal", True, [5, 5, 5, 5]),
    case("h-max-early-k-late", True, [10**6, 1, 1, 10**6]),
    case("h-i-after-j-trap", True, [1, 100, 2, 3]),
    case("h-k-must-follow", True, [3, 100, 1, 2]),
]
for i, (n, hi) in enumerate([(5, 10), (20, 100), (300, 10**6), (1500, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(1, hi) for _ in range(n)]))
tests.append(case("h-large", True, [rng.randint(1, 10**6) for _ in range(30000)]))
big = [rng.randint(1, 1000) for _ in range(30000)]; big[100] = 10**6; big[200] = 1; big[-1] = 10**6
tests.append(case("h-large-overflow", True, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
