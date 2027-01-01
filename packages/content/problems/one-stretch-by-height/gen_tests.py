"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against ordering every stretch."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(heights, k):
    return max(heights[:i] + sorted(heights[i:i + k]) + heights[i + k:] for i in range(len(heights) - k + 1))


def case(id, hidden, heights, k, explanation=None):
    assert 1 <= k <= len(heights) <= 10**5 and sorted(heights) == list(range(1, len(heights) + 1)), id
    got = mod.Solution().bestRow(list(heights), k)
    if len(heights) <= 1000: assert got == brute(heights, k), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestRow", "args": [heights, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def shuffled(rng, n):
    row = list(range(1, n + 1)); rng.shuffle(row)
    return row


def falling(rng, n, swaps):
    """A falling row with some neighbours swapped."""
    row = list(range(n, 0, -1))
    for _ in range(swaps):
        i = rng.randrange(n - 1); row[i], row[i + 1] = row[i + 1], row[i]
    return row


def rising(n, run):
    """A rising row in which the last two of every `run` singers are swapped."""
    row = list(range(1, n + 1))
    for i in range(run - 2, n - 1, run): row[i], row[i + 1] = row[i + 1], row[i]
    return row


for n in range(1, 8):
    for row in itertools.permutations(range(1, n + 1)):
        for k in range(1, n + 1): assert mod.Solution().bestRow(list(row), k) == brute(list(row), k), (row, k)

rng = random.Random(92)
tests = [
    case("s1", False, [3, 6, 2, 5, 4, 1], 3, "The four possible rows are in the table. `3 6 2 4 5 1` and `3 6 2 1 4 5` are the largest up to the third singer, and 4 is taller than 1."),
    case("s2", False, [2, 5, 1, 3, 4], 3, "The last three singers already stand in order, so choosing them leaves the row as it is. Every other stretch makes it smaller."),
    case("s3", False, [4, 2, 3, 1], 4, "The only stretch is the whole row."),
    case("h-single", True, [1], 1),
    case("h-k-one", True, [3, 1, 2], 1),
    case("h-falling", True, list(range(12, 0, -1)), 4),
    case("h-rising", True, list(range(1, 10)), 5),
    case("h-ordered-last", True, [9, 8, 7, 6, 5, 4, 1, 2, 3], 3),
    case("h-late-drop", True, [2, 3, 4, 5, 6, 7, 8, 1], 7),
    case("h-late-swap", True, [1, 2, 3, 4, 6, 5, 7, 8, 9, 11, 10, 12], 6),
]
for i, (n, k) in enumerate([(12, 5), (40, 6), (150, 20), (400, 150)]): tests.append(case(f"h-rand-{i}", True, shuffled(rng, n), k))
tests.append(case("h-nearly-falling", True, falling(rng, 300, 120), 9))
tests.append(case("h-runs", True, rising(300, 59), 60))
tests.append(case("h-large-falling", True, falling(rng, 2000, 600), 900))
tests.append(case("h-large-runs", True, rising(4000, 1999), 2000))
tests.append(case("h-large-random", True, shuffled(rng, 12000), 6000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
