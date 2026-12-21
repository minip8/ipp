"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against brute force on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(nums):
    s = set()
    for i in range(len(nums)):
        v = 0
        for j in range(i, len(nums)):
            v |= nums[j]; s.add(v)
    return len(s)


def case(id, hidden, nums, explanation=None):
    got = mod.Solution().countDistinctOrs(list(nums))
    if len(nums) <= 600:
        assert got == brute(nums), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countDistinctOrs", "args": [nums]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(8)
tests = [
    case("s1", False, [1, 2, 4], "1, 2, 4, 3, 6 and 7."),
    case("s2", False, [1, 1, 2], "1, 2 and 3: [1], [1, 1] and the second [1] all give 1."),
    case("s3", False, [0], "The only subarray ORs to 0."),
    case("h-zeros", True, [0] * 10),
    case("h-powers", True, [1 << i for i in range(30)]),
    case("h-powers-reversed", True, [1 << i for i in range(29, -1, -1)]),
    case("h-max-values", True, [10**9, 0, 10**9, 1, 536870912]),
]
for i, (n, hi) in enumerate([(10, 7), (50, 255), (300, 10**9), (600, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, hi) for _ in range(n)]))
# Large: sparse bits keep the per-index chains long.
tests.append(case("h-large-sparse-bits", True, [1 << rng.randint(0, 29) for _ in range(25000)]))
tests.append(case("h-large-random", True, [rng.randint(0, 10**9) for _ in range(20000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
