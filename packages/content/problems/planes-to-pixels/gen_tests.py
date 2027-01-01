"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against labelling every value with its coordinates and sorting by the new order."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(data, n, c, h, w):
    places = itertools.product(range(n), range(c), range(h), range(w))
    labelled = [((i, y, x, ch), v) for (i, ch, y, x), v in zip(places, data)]
    return [v for _, v in sorted(labelled)]


def case(id, hidden, data, n, c, h, w, explanation=None):
    assert len(data) == n * c * h * w <= 20000
    got = mod.Solution().toPixels(list(data), n, c, h, w)
    assert got == brute(data, n, c, h, w), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "toPixels", "args": [data, n, c, h, w]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(4)
rand = lambda *size: ([rng.randint(0, 255) for _ in range(size[0] * size[1] * size[2] * size[3])], *size)
tests = [
    case("s1", False, list(range(1, 13)), 1, 2, 2, 3, explanation="Each pixel has one value from the first plane and one from the second: 1 and 7, then 2 and 8, up to 6 and 12."),
    case("s2", False, [10, 11, 20, 21, 30, 31, 40, 41, 50, 51, 60, 61], 2, 3, 1, 2,
         explanation="The first image has the planes 10 11, 20 21 and 30 31, so its two pixels are 10 20 30 and 11 21 31. The second image follows in the same way."),
    case("s3", False, [9, 8, 7, 6], 1, 1, 2, 2, explanation="With one channel both orders are the same."),
    case("h-one-value", True, [255], 1, 1, 1, 1),
    case("h-one-pixel", True, *rand(1, 9, 1, 1)),
    case("h-one-pixel-batch", True, *rand(5, 4, 1, 1)),
    case("h-one-row", True, *rand(1, 3, 1, 8)),
    case("h-one-column", True, *rand(1, 3, 8, 1)),
    case("h-square", True, *rand(1, 3, 4, 4)),
    case("h-four-sizes", True, *rand(2, 3, 4, 5)),
    case("h-four-sizes-down", True, *rand(5, 4, 3, 2)),
    case("h-gray-batch", True, *rand(6, 1, 3, 4)),
    case("h-many-channels", True, *rand(2, 64, 3, 5)),
    case("h-wide", True, *rand(1, 2, 1, 1000)),
    case("h-large", True, *rand(3, 4, 30, 50)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
