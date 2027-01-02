"""Regenerates tests.json deterministically. C++ only: the expected values come from a dictionary of cells."""
import json, random, pathlib

here = pathlib.Path(__file__).parent


class Script:
    def __init__(self):
        self.calls, self.expected, self.cells, self.size = [], [], {}, None

    def do(self, method, *args, result=None):
        self.calls.append({"method": method, "args": list(args)})
        self.expected.append(result)
        return self

    def make(self, r, c):
        assert r >= 1 and c >= 1 and r * c <= 200_000 and r <= 20_000
        self.cells, self.size = {}, (r, c)
        return self.do("make", r, c, result=True)

    def failing(self, r, c):
        self.size = None
        return self.do("makeFailing", r, c, result=False)

    def huge(self, rb, r, cb, c):
        rows, cols = 2**rb + r, 2**cb + c
        assert rows < 2**64 and cols < 2**64 and rows * cols > 2**22
        self.size = None
        return self.do("makeHuge", rb, r, cb, c, result=False)

    def zero(self):
        return self.do("notZero", result=0)

    def set(self, i, j, v):
        r, c = self.size
        assert 0 <= i < r and 0 <= j < c
        self.cells[i * c + j] = v
        return self.do("set", i, j, v)

    def get(self, i, j):
        return self.do("get", i, j, result=self.cells.get(i * self.size[1] + j, 0))

    def flat(self, k):
        assert 0 <= k < self.size[0] * self.size[1]
        return self.do("getFlat", k, result=self.cells.get(k, 0))

    def fill(self):
        n = self.size[0] * self.size[1]
        self.cells = {k: k + 1 for k in range(n)}
        return self.do("fillAndCount", result=n)

    def end(self):
        return self.do("release", result=0).do("errors", result=[])


def case(id, s, explanation=None):
    assert len(s.calls) <= 1000, id
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [], "calls": s.calls, "expected": s.expected}
    if explanation:
        t["explanation"] = explanation
    return t


def sizes(pairs):
    s = Script()
    for r, c in pairs:
        s.make(r, c).zero().fill().flat(r * c - 1).get(r - 1, 0).get(0, c - 1)
    return s.end()


def rand(seed, grids, each, biggest):
    rng, s = random.Random(seed), Script()
    for _ in range(grids):
        r, c = rng.randint(1, biggest), rng.randint(1, biggest)
        s.make(r, c)
        for _ in range(each):
            i, j = rng.randrange(r), rng.randrange(c)
            x = rng.random()
            if x < 0.5: s.set(i, j, rng.randint(1, 10**9))
            elif x < 0.75: s.get(i, j)
            else: s.flat(i * c + j)
        if rng.random() < 0.3: s.failing(r, c).do("release", result=0)
    return s.end()


huge = Script()
for args in [(1, 0, 59, 1), (59, 1, 1, 0), (0, 0, 60, 0), (0, 0, 60, 1), (32, 0, 32, 0), (32, 0, 28, 0), (61, 0, 0, 0), (61, 1, 0, 0),
             (60, 0, 0, 0), (63, 0, 1, 0), (1, 1, 62, 5), (0, 0, 63, 7), (3, 0, 40, 0)]:
    huge.huge(*args)
huge.make(2, 2).zero().end()

fail = Script().failing(5, 5).do("release", result=0).make(5, 5).zero().failing(1, 1).failing(300, 300).make(1, 1).zero().end()

tests = [
    case("s1", Script().make(3, 2).zero().set(1, 1, 7).get(1, 1).flat(3).end(),
         "Row 1 begins at cell number 2, so its column 1 is number 3. No cell was written before, so none is different from 0."),
    case("s2", Script().make(2, 5).fill().get(1, 0).flat(5).make(5, 2).zero().end(),
         "All 10 cells keep their numbers. They are numbered from 1, so the first cell of row 1 has 6. The second grid is new and all 0."),
    case("s3", Script().failing(4, 4).huge(1, 0, 59, 1).make(1, 1).zero().end(),
         "At first there is no memory. Then the cells alone would take more than 2^64 bytes. Both times the result is nullptr."),
    case("h-one-row", sizes([(1, 1), (1, 2), (1, 9), (1, 1000)])),
    case("h-one-column", sizes([(2, 1), (3, 1), (9, 1), (1000, 1)])),
    case("h-odd-and-even-rows", sizes([(r, 7) for r in range(1, 20)])),
    case("h-not-square", sizes([(3, 50), (50, 3), (17, 18), (18, 17)])),
    case("h-huge", huge),
    case("h-no-memory", fail),
    case("h-large", sizes([(447, 447), (20_000, 10), (9, 22_222)])),
    case("h-random-small", rand(1, 20, 25, 6)),
    case("h-random", rand(2, 20, 40, 90)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
