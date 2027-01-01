"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the height of each bush on each night, defined from the three heights of the night before."""
import functools, itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(heights):
    n = len(heights)

    @functools.cache
    def height(i, night):
        if night == 0 or i in (0, n - 1): return heights[i]
        l, h, r = (height(j, night - 1) for j in (i - 1, i, i + 1))
        return h + (h < min(l, r)) - (h > max(l, r))

    nights = n + max(heights) + 2
    rows = [[height(i, night) for i in range(n)] for night in range(nights + 1)]
    assert rows[-1] == rows[-2], heights
    return rows[-1]


def case(id, hidden, heights, explanation=None):
    got = mod.Solution().finalHeights(list(heights))
    if len(heights) <= 60: assert got == brute(heights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "finalHeights", "args": [heights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for n in range(1, 7):
    for heights in itertools.product(range(4), repeat=n): case("small", True, list(heights))

rng = random.Random(5)
tests = [
    case("s1", False, [5, 2, 6, 3, 3], "Bush 1 grows twice and bush 2 is cut twice. Then no inner bush is lower or higher than both neighbours."),
    case("s2", False, [0, 1, 0, 1], "On the first night bush 1 is cut and bush 2 grows, both judged by the evening before: [0, 0, 1, 1]. Nothing changes after that."),
    case("s3", False, [7, 7, 4, 4, 9], "Every inner bush is level with one of its neighbours, so nothing ever changes."),
    case("h-one", True, [3]),
    case("h-two", True, [9, 1]),
    case("h-peak", True, [0, 400, 0]),
    case("h-valley", True, [400, 0, 399]),
    case("h-sorted", True, list(range(0, 40, 3))),
    case("h-zigzag", True, [i % 2 for i in range(51)]),
    case("h-zigzag-even", True, [i % 2 for i in range(60)]),
    case("h-plateaus", True, [2, 5, 5, 2, 8, 2, 2, 5, 1, 1, 6, 6, 0]),
]
for i, (n, top) in enumerate([(8, 9), (30, 3), (60, 100), (400, 400), (400, 2)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)]))
tests.append(case("h-slowest", True, [399 * (i % 2) for i in range(400)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
