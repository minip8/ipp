"""Regenerates tests.json deterministically from the Python reference solution."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(nums):
    r = lambda x: int(str(x)[::-1])
    n = len(nums)
    return sum(1 for i in range(n) for j in range(i + 1, n) if nums[i] + r(nums[j]) == nums[j] + r(nums[i])) % (10**9 + 7)


def case(id, hidden, nums, explanation=None):
    got = mod.Solution().countBalancedPairs(list(nums))
    if len(nums) <= 400:
        assert got == brute(nums), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countBalancedPairs", "args": [nums]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(11)
tests = [
    case("s1", False, [42, 11, 1, 97], "(0, 3): 42 + 79 = 97 + 24; (1, 2): 11 + 1 = 1 + 11."),
    case("s2", False, [13, 10, 35, 24, 76], "13, 35 and 24 share x - rev(x) = -18 (three pairs); 10 and 76 share 9 (one pair)."),
    case("s3", False, [5], "One number makes no pair."),
    case("h-trailing-zeros", True, [10, 100, 1000, 1, 120, 21]),
    case("h-palindromes", True, [0, 7, 11, 121, 1001, 9, 44]),
    case("h-all-same", True, [123] * 50),
    case("h-max-values", True, [10**9, 999999999, 1, 1000000000, 0]),
]
for i, n in enumerate([10, 50, 200, 400]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, 10**rng.randint(1, 9)) for _ in range(n)]))
# Many palindromes (key 0): about 25000^2 / 2 pairs, past 2^31 and past the modulus.
pal = [int(s + s[::-1]) for s in (str(rng.randint(1, 9999)) for _ in range(25000))]
tests.append(case("h-large-count", True, pal))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
