"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look at every other block."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(hs):
    return [i for i, h in enumerate(hs) if all(x < h for x in hs[:i]) or all(x < h for x in hs[i + 1:])]


def case(id, hidden, heights, explanation=None):
    got = mod.Solution().withView(list(heights))
    if len(heights) <= 1000: assert got == brute(heights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "withView", "args": [heights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(1762)
for _ in range(3000):
    hs = [rng.randint(1, 5) for _ in range(rng.randint(1, 9))]
    assert mod.Solution().withView(hs) == brute(hs), hs

n = 6000
climb = sorted(rng.sample(range(1, 10 * n), n))
tests = [
    case("s1", False, [4, 2, 6, 3, 6, 1, 5, 5], "Blocks 0 and 2 see the lake, blocks 4 and 7 see the sea. Block 6 is hidden from the sea by block 7, which is just as high."),
    case("s2", False, [3, 8, 5, 2], "Blocks 0 and 1 see the lake. Blocks 1, 2 and 3 see the sea. Block 1 sees both and is listed once."),
    case("s3", False, [7, 7, 7], "Block 0 has nothing between it and the lake, and block 2 has nothing between it and the sea. Block 1 has an equally high block on both sides."),
    case("h-one", True, [10**9]),
    case("h-two-equal", True, [5, 5]),
    case("h-two", True, [1, 2]),
    case("h-rising", True, list(range(1, 41))),
    case("h-falling", True, list(range(40, 0, -1))),
    case("h-valley", True, [9, 7, 5, 3, 1, 2, 4, 6, 8]),
    case("h-steps", True, [1, 1, 2, 2, 3, 3, 3, 2, 2, 1, 1]),
    case("h-huge", True, [10**9 - 1, 10**9, 10**9 - 1, 10**9, 1]),
]
for i, (k, top) in enumerate([(12, 6), (100, 30), (1000, 10**9), (1000, 20)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(1, top) for _ in range(k)]))
tests.append(case("h-large-flat", True, [7] * 20000))
tests.append(case("h-large-hill", True, climb + climb[::-1]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
