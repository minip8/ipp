"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a sorted set."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(a, b, c):
    return sorted(set(a) | set(b) | set(c))


def case(id, hidden, a, b, c, explanation=None):
    got = mod.Solution().mergeTimes(list(a), list(b), list(c))
    assert all(x == sorted(x) for x in (a, b, c)) and got == brute(a, b, c), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mergeTimes", "args": [a, b, c]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def times(rng, n, low, high):
    return sorted(rng.randint(low, high) for _ in range(n))


rng = random.Random(88)
for _ in range(3000):
    ls = [times(rng, rng.randint(0, 6), -4, 4) for _ in range(3)]
    assert mod.Solution().mergeTimes(*ls) == brute(*ls), ls

LOW, HIGH = -2**31, 2**31 - 1
tests = [
    case("s1", False, [-5, 0, 0, 12], [0, 3, 12, 12, 40], [-5, -5, 7], "The times -5, 0 and 12 are each in two of the lists, and are returned once."),
    case("s2", False, [], [2, 2, 2], [], "Two cameras saw nothing. The third wrote down the same time three times."),
    case("s3", False, [1, 2], [1, 2, 3], [-1, 9, 10], "The times 1 and 2 are in two lists. The list c has both the first time and the last two."),
    case("h-all-empty", True, [], [], []),
    case("h-zero", True, [0], [0, 0], [0]),
    case("h-minus-one", True, [-1, -1], [], [-1, 0]),
    case("h-extremes", True, [LOW, LOW, HIGH], [LOW, 0, HIGH, HIGH], [HIGH]),
    case("h-only-largest", True, [], [HIGH], []),
    case("h-one-after-other", True, [7, 8, 9], [4, 5, 6], [1, 2, 3]),
    case("h-same", True, [1, 3, 5, 7], [1, 3, 5, 7], [1, 3, 5, 7]),
    case("h-c-empty", True, [1, 4, 4, 6], [2, 4, 5], []),
    case("h-a-empty", True, [], [-3, -3, 8], [-9, -3, 8, 8, 11]),
]
for i, (n, span) in enumerate([(12, 8), (60, 50), (400, 10**6), (400, 2**31 - 1)]):
    tests.append(case(f"h-rand-{i}", True, *[times(rng, rng.randint(n // 2, n), -span, span) for _ in range(3)]))
tests.append(case("h-large-copies", True, [-7] * 6000 + [3] * 2000, [-7] * 5000, [0] * 4000 + [3] * 3000))
tests.append(case("h-large", True, *[times(rng, n, -30000, 30000) for n in (2500, 4000, 3000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [len(t["expected"][0]) for t in tests])
