"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the exact sum, which Python's integers can hold."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

LOW, HIGH = -2**31, 2**31 - 1


def brute(heights):
    total, n = sum(heights), len(heights)
    low, high = LOW, HIGH
    while low < high:  # the largest a with a * n <= total
        mid = (low + high + 1) // 2
        if mid * n <= total: low = mid
        else: high = mid - 1
    return low


def case(id, hidden, heights, explanation=None):
    assert 1 <= len(heights) <= 10**5 and all(LOW <= x <= HIGH for x in heights), id
    got = mod.Solution().average(list(heights))
    assert got == brute(heights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "average", "args": [heights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(446)
for _ in range(2000):
    size = rng.choice([3, 50, HIGH])
    a = [rng.randint(-size, size) for _ in range(rng.randint(1, 9))]
    assert mod.Solution().average(list(a)) == brute(a), a

tests = [
    case("s1", False, [4, -9, 2], "The sum is -3, so the average is exactly -1."),
    case("s2", False, [2147483647, 2147483646], "The average is 2147483646.5, rounded down."),
    case("s3", False, [-1, 0, 0, 0], "The average is -0.25. Rounded down, that is -1."),
    case("h-single-low", True, [LOW]),
    case("h-single-high", True, [HIGH]),
    case("h-all-low", True, [LOW] * 3),
    case("h-all-high", True, [HIGH] * 7),
    case("h-almost-all-low", True, [LOW] * 6 + [LOW + 1]),
    case("h-opposites", True, [LOW, HIGH] * 50),
    case("h-zeros", True, [0] * 5),
    case("h-only-leftovers", True, [1] * 99 + [2]),
    case("h-just-below-one", True, [1] * 99 + [0]),
    case("h-just-below-zero", True, [0] * 999 + [-1]),
    case("h-high-then-low", True, [HIGH] * 300 + [LOW] * 300),
    case("h-rand-small", True, [rng.randint(-9, 9) for _ in range(500)]),
    case("h-rand-below", True, [rng.randint(LOW, -1) for _ in range(777)]),
    case("h-rand-wide", True, [rng.randint(LOW, HIGH) for _ in range(1000)]),
    case("h-large", True, [rng.randint(HIGH - 10**6, HIGH) for _ in range(14000)]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
