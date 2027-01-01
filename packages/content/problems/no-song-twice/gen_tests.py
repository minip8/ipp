"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting the different songs of every range."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(played, ranges):
    return [len(set(played[a:b + 1])) == b + 1 - a for a, b in ranges]


def case(id, hidden, played, ranges, explanation=None):
    got = mod.Solution().withoutRepeat(played, ranges)
    if len(played) * len(ranges) <= 10**6: assert got == brute(played, ranges), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "withoutRepeat", "args": [played, ranges]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def every(n): return [[a, b] for a in range(n) for b in range(a, n)]


def rand(rng, n, songs, q, longest):
    ranges = []
    for _ in range(q):
        a = rng.randrange(n)
        ranges.append([a, min(n - 1, a + rng.randrange(longest))])
    return [rng.randint(1, songs) for _ in range(n)], ranges


rng = random.Random(3)
for _ in range(1500):
    n = rng.randint(1, 9)
    played = [rng.randint(1, rng.choice([3, 6, 12])) for _ in range(n)]
    assert mod.Solution().withoutRepeat(played, every(n)) == brute(played, every(n)), played

tests = [
    case("s1", False, [8, 3, 5, 3, 9, 8], [[0, 2], [0, 3], [2, 5], [1, 4], [3, 3]],
         "Song 3 is at positions 1 and 3, and both [0, 3] and [1, 4] contain the two. No other range contains a repeat."),
    case("s2", False, [4, 4, 1, 2], [[0, 3], [1, 3], [0, 0]], "Only the first range has both plays of song 4."),
    case("s3", False, [1, 2, 2, 1], [[1, 3], [2, 3], [0, 3], [0, 1]], "[1, 3] has song 2 twice, and [0, 3] has songs 1 and 2 twice. The other two have two different songs each."),
    case("h-no-ranges", True, [5, 5], []),
    case("h-single", True, [10**9], [[0, 0], [0, 0]]),
    case("h-all-same", True, [7] * 8, every(8)),
    case("h-all-different", True, [6, 10**9, 3, 1, 9, 10**9 - 1], every(6)),
    case("h-nested", True, [1, 2, 3, 3, 2, 1, 4, 5, 1], every(9)),
]
for i, a in enumerate([(12, 6, 30, 8), (60, 40, 120, 16), (300, 10**9, 200, 300), (900, 3000, 900, 120)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))

# The same 5000 songs in the same order again and again: a range has a repeat exactly when it is longer than that.
turn = rng.sample(range(1, 9999), 5000)
ranges = []
for _ in range(5000):
    a = rng.randrange(4900)
    ranges.append([a, a + 4999 + rng.randint(-3, 2)])
tests.append(case("h-large-long-ranges", True, turn * 2, ranges))
assert tests[-1]["expected"][0] == [b - a < 5000 for a, b in ranges]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
