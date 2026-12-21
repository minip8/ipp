"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against brute force on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def case(id, hidden, nums, k, explanation=None):
    got = mod.Solution().bestWindowMinimum(list(nums), k)
    if len(nums) * k <= 10**6:
        assert got == max(min(nums[i:i + k]) for i in range(len(nums) - k + 1)), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestWindowMinimum", "args": [nums, k]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(23)
tests = [
    case("s1", False, [8, 2, 4, 6, 5, 1], 3, "Window minimums 2, 2, 4, 1."),
    case("s2", False, [1, 2, 3, 1, 2], 1, "Windows of one minute: the largest value."),
    case("s3", False, [2, 5, 4, 6, 8], 5, "One window: the minimum of everything."),
    case("h-zeros", True, [0, 0, 0], 2),
    case("h-decreasing", True, list(range(100, 0, -1)), 7),
    case("h-increasing", True, list(range(1, 101)), 7),
    case("h-equal-runs", True, [5, 5, 1, 5, 5, 5, 1, 5], 3),
    case("h-max-values", True, [10**9, 10**9, 0, 10**9], 2),
]
for i, (n, k, hi) in enumerate([(10, 3, 10), (100, 10, 50), (1000, 50, 10**9), (2000, 400, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, hi) for _ in range(n)], k))
tests.append(case("h-large-wide-window", True, [rng.randint(0, 10**9) for _ in range(16000)], 8000))
valley = [abs(i - 8000) * 1000 for i in range(16000)]
tests.append(case("h-large-valley", True, valley, 100))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
