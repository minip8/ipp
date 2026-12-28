"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the six distances of every set of four pins."""
import itertools, json, math, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def is_square(four):
    d = sorted((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 for a, b in itertools.combinations(four, 2))
    return d[0] == d[3] and d[4] == d[5] == 2 * d[0]


def case(id, hidden, pins, explanation=None, known=None):
    got = mod.Solution().countSquares([list(p) for p in pins])
    assert len(set(map(tuple, pins))) == len(pins) <= 1000, id
    if len(pins) <= 36: assert got == sum(map(is_square, itertools.combinations(pins, 4))), id
    if known is not None: assert got == known, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countSquares", "args": [pins]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def grid(k): return [[x, y] for x in range(k) for y in range(k)]
def grid_squares(k): return k * k * (k * k - 1) // 12


def rand(rng, n, w, h):
    return [[c % w - w // 2, c // w - h // 2] for c in rng.sample(range(w * h), n)]


def scattered(rng, squares, extra):
    """Far apart squares of all tilts, some with a corner moved by one, and loose pins."""
    pins = set()
    for i in range(squares):
        x, y = rng.randint(-500000, 500000), rng.randint(-500000, 500000)
        a, b = rng.randint(1, 400000), rng.randint(-400000, 400000)
        pins |= {(x, y), (x + a, y + b), (x + a - b, y + b + a), (x - b + (i % 3 == 0), y + a)}
    for _ in range(extra): pins.add((rng.randint(-10**6, 10**6), rng.randint(-10**6, 10**6)))
    pins = [list(p) for p in pins if max(map(abs, p)) <= 10**6]
    pins.sort(); rng.shuffle(pins)
    return pins


rng = random.Random(31)
for n in range(1, 13):
    for _ in range(20):
        pins = rand(rng, n, 4, 4)
        assert mod.Solution().countSquares(pins) == sum(map(is_square, itertools.combinations(pins, 4)))
big = grid(31); rng.shuffle(big)
tests = [
    case("s1", False, [[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [3, 1]], "One square parallel to the axes with side 2, and one standing on its corner at [2, 0]."),
    case("s2", False, grid(3), "Four squares of side 1, one of side 2, and the tilted one through the middles of the four outer sides."),
    case("s3", False, [[0, 0], [3, 1], [2, 4], [-1, 3], [5, 0], [5, 3], [7, 0], [7, 3]],
         "The first four pins form a tilted square. The other four form a rectangle of 2 by 3, which does not count."),
    case("h-one", True, [[5, -5]]),
    case("h-line", True, [[i, 2 * i] for i in range(-15, 15)]),
    case("h-rhombus", True, [[0, 0], [5, 0], [8, 4], [3, 4], [0, 5], [4, 3], [4, 8]]),
    case("h-odd-diagonal", True, [[0, 0], [1, 2], [1, 0], [0, 1], [2, 1], [-1, 1], [1, 1]]),
    case("h-far-corners", True, [[-10**6, -10**6], [10**6, -10**6], [10**6, 10**6], [-10**6, 10**6], [0, 10**6], [10**6, 0], [0, -10**6], [-10**6, 0]]),
]
for i, a in enumerate([(12, 4, 4), (25, 6, 6), (36, 7, 8), (200, 20, 20), (600, 200, 4)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [
    case("h-scattered", True, scattered(rng, 180, 150)),
    case("h-grid", True, big, known=grid_squares(31)),
    case("h-sparse-large", True, rand(rng, 1000, 2000, 1000)),
    case("h-dense-large", True, rand(rng, 1000, 40, 40)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
