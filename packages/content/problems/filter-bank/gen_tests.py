"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding each image value to every output whose filter covers it."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(image, filters, stride, padding):
    H, W, R, S = len(image[0]), len(image[0][0]), len(filters[0][0]), len(filters[0][0][0])
    rows = sum(1 for a in range(200) if a * stride + R <= H + 2 * padding)
    cols = sum(1 for b in range(200) if b * stride + S <= W + 2 * padding)
    out = [[[0] * cols for _ in range(rows)] for _ in filters]
    for c, channel in enumerate(image):
        for y, line in enumerate(channel):
            for x, value in enumerate(line):
                for a in range(rows):
                    for b in range(cols):
                        i, j = y + padding - a * stride, x + padding - b * stride
                        if 0 <= i < R and 0 <= j < S:
                            for f, weights in enumerate(filters): out[f][a][b] += value * weights[c][i][j]
    return out


def case(id, hidden, image, filters, stride, padding, explanation=None):
    got = mod.Solution().applyFilters(json.loads(json.dumps(image)), filters, stride, padding)
    if len(image[0]) * len(image[0][0]) <= 400: assert got == brute(image, filters, stride, padding), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "applyFilters", "args": [image, filters, stride, padding]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, C, H, W, F, R, S, stride, padding, top=9):
    grid = lambda h, w: [[rng.randint(-top, top) for _ in range(w)] for _ in range(h)]
    return [grid(H, W) for _ in range(C)], [[grid(R, S) for _ in range(C)] for _ in range(F)], stride, padding


rng = random.Random(631)
for _ in range(200):
    H, W, p = rng.randint(1, 6), rng.randint(1, 6), rng.randint(0, 2)
    case("check", True, *rand(rng, rng.randint(1, 3), H, W, rng.randint(1, 3), rng.randint(1, min(4, H + 2 * p)), rng.randint(1, min(4, W + 2 * p)), rng.randint(1, 4), p))
full = lambda C, H, W, v: [[[v] * W for _ in range(H)] for _ in range(C)]
tests = [
    case("s1", False, [[[1, 2, 0], [0, 1, 3], [2, 0, 1]]], [[[[1, 0], [0, 2]]]], 1, 0,
         "Each number is the value under the top left of the filter plus twice the value under its bottom right: 1 + 2, 2 + 6, 0 + 0 and 1 + 2."),
    case("s2", False, [[[1, 2, 3], [4, 5, 6]], [[1, 0, 1], [0, 1, 0]]], [[[[1, 1]], [[10, 0]]], [[[0, 0]], [[0, -1]]]], 1, 0,
         "The first filter adds two neighbours of channel 0 and ten times the left value of channel 1, so its first number is 1 + 2 + 10. The second filter only negates the right value of channel 1."),
    case("s3", False, [[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]], [[[[1, 1], [1, 1]]]], 2, 1,
         "With zeros around it the image has 5 rows and 6 columns, so the filter stands at 2 heights and 3 places across. The first row is 1, 2 + 3 and 4; the last row of zeros is never reached."),
    case("h-one-cell", True, [[[-7]]], [[[[6]]]], 1, 0),
    case("h-one-cell-padded", True, [[[5]]], [[[[1, 2, 3], [4, 5, 6], [7, 8, 9]]]], 1, 2),
    case("h-exact-fit", True, *rand(rng, 2, 3, 5, 2, 3, 5, 8, 0)),
    case("h-stride-skips-edge", True, *rand(rng, 1, 6, 9, 1, 3, 2, 4, 0)),
    case("h-stride-larger-than-filter", True, *rand(rng, 2, 9, 11, 2, 1, 2, 5, 1)),
    case("h-only-padding-corners", True, *rand(rng, 1, 2, 2, 1, 1, 1, 3, 10)),
    case("h-one-by-one-filters", True, *rand(rng, 4, 4, 5, 3, 1, 1, 1, 0)),
    case("h-extremes", True, full(8, 12, 12, -100), [full(8, 11, 11, 100), full(8, 11, 11, -100)], 1, 1),
    case("h-wide", True, *rand(rng, 2, 1, 40, 3, 1, 7, 2, 3)),
    case("h-tall", True, *rand(rng, 2, 40, 1, 3, 6, 1, 3, 0)),
    case("h-five-by-five", True, *rand(rng, 3, 5, 5, 2, 3, 3, 1, 0, 100)),
    case("h-rand", True, *rand(rng, 3, 17, 14, 4, 4, 5, 2, 2, 100)),
    case("h-large", True, *rand(rng, 3, 64, 50, 4, 5, 5, 1, 2, 100)),
    case("h-large-filters", True, *rand(rng, 4, 40, 48, 16, 11, 9, 4, 3, 100)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
