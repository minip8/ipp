"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against cutting the fields out of the words written as binary strings."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

TOP = 2**32 - 1


def brute(words, knobs):
    text = [format(w, "032b") for w in words]
    return [int(text[w][32 - offset - width:32 - offset], 2) for w, offset, width in knobs]


def case(id, hidden, words, knobs, explanation=None):
    assert 1 <= len(words) <= 64 and all(0 <= w <= TOP for w in words) and len(knobs) <= 1000
    assert all(0 <= w < len(words) and 0 <= o <= 31 and n >= 1 and o + n <= 32 for w, o, n in knobs), id
    got = mod.Solution().readKnobs(list(words), [list(k) for k in knobs])
    assert got == brute(words, knobs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readKnobs", "args": [words, knobs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, k):
    knobs = []
    for _ in range(k):
        offset = rng.randint(0, 31)
        knobs.append([rng.randrange(n), offset, rng.randint(1, 32 - offset)])
    return [rng.randint(0, TOP) for _ in range(n)], knobs


rng = random.Random(23)
tests = [
    case("s1", False, [1513910758, 4000000000], [[0, 0, 4], [0, 4, 9], [0, 28, 4], [1, 0, 32], [1, 31, 1]],
         "The first three knobs are in the picture. Knob 3 is all of word 1, and knob 4 is only its highest bit, which is 1."),
    case("s2", False, [214], [[0, 0, 1], [0, 1, 1], [0, 2, 3], [0, 5, 2], [0, 7, 1], [0, 8, 24]],
         "214 is 11010110 in binary. From the lowest bit up, the knobs hold 0, 1, 101, 10 and 1. All the bits above are 0."),
    case("s3", False, [0, 4294967295, 0], [[1, 16, 16], [1, 3, 5], [2, 0, 32], [1, 0, 32]],
         "Every bit of word 1 is 1, so its knobs hold the largest value that fits: 65535, 31 and 4294967295. Word 2 is 0."),
    case("h-no-knobs", True, [7], []),
    case("h-zero", True, [0], [[0, 0, 32], [0, 31, 1], [0, 5, 7]]),
    case("h-full-width", True, [TOP, 2**31, 2**31 - 1, 1], [[3, 0, 32], [2, 0, 32], [1, 0, 32], [0, 0, 32]]),
    case("h-top-bit", True, [2**31, 2**31 - 1], [[0, 31, 1], [1, 31, 1], [0, 1, 31], [0, 0, 31], [1, 0, 31], [1, 1, 31], [0, 24, 8]]),
    case("h-single-bits", True, [2882400018], [[0, i, 1] for i in range(32)]),
    case("h-every-width-low", True, [3735928559], [[0, 0, w] for w in range(1, 33)]),
    case("h-every-width-high", True, [3735928559], [[0, 32 - w, w] for w in range(1, 33)]),
    case("h-overlap-repeat", True, [305419896, 2596069104], [[1, 4, 12], [1, 8, 12], [1, 4, 12], [0, 4, 12], [1, 0, 32]]),
]
for i, (n, k) in enumerate([(2, 10), (10, 60), (64, 300)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, k)))
tests.append(case("h-most", True, *rand(rng, 64, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
