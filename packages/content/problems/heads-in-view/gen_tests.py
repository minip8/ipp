"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the visibility rule applied to every pair."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(hs):
    return [sum(not any(x > hs[j] and x > hs[i] for x in hs[j + 1:i]) for j in range(i)) for i in range(len(hs))]


def case(id, hidden, heights, explanation=None):
    got = mod.Solution().countVisible(list(heights))
    if len(heights) <= 200: assert got == brute(heights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countVisible", "args": [heights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


# The line from the report: the fan at the back sees six.
assert brute([1, 10, 6, 7, 9, 8, 2, 4, 3, 5])[-1] == 6
for n in range(1, 7):
    for hs in itertools.product(range(1, 5), repeat=n):
        assert mod.Solution().countVisible(list(hs)) == brute(hs), hs

rng = random.Random(342)
def rand(n, top): return [rng.randint(1, top) for _ in range(n)]

tests = [
    case("s1", False, [6, 9, 4, 7, 3, 5], "The fan at the back sees 3, 7 and 9. The 7 hides the 4 and the 9 hides the 6, since each is taller than both the hidden fan and the viewer."),
    case("s2", False, [5, 5, 2, 5, 3], "Equal heights do not block. The last fan sees all three fans of height 5, but the 2 is hidden behind the nearest of them."),
    case("s3", False, [2, 3, 1, 8], "The 8 is taller than everyone, so nobody can be taller than both. The 1 sees only the 3, which hides the 2."),
    case("h-one", True, [7]),
    case("h-two", True, [10**9, 1]),
    case("h-rising", True, list(range(1, 41))),
    case("h-falling", True, list(range(40, 0, -1))),
    case("h-equal", True, [4] * 30),
    case("h-valley", True, list(range(20, 0, -1)) + list(range(1, 21))),
    case("h-hill", True, list(range(1, 21)) + list(range(20, 0, -1))),
    case("h-equal-then-shorter", True, [3, 9, 9, 1, 9, 6, 6, 2, 6, 6, 4, 9, 5, 6, 1]),
]
for i, (n, top) in enumerate([(50, 5), (200, 12), (200, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(n, top)))
tests.append(case("h-large-random", True, rand(6000, 10**6)))
tests.append(case("h-large-equal", True, [1] * 12000))
tests.append(case("h-large-falling", True, [9000 - i // 2 for i in range(12000)]))
tests.append(case("h-large-plateau", True, [2] * 6000 + [1] * 6000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
