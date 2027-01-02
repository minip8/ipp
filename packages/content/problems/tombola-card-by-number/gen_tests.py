"""Regenerates tests.json from the Python reference solution. For small cards it is checked against a list of all valid
cards made by trying every filling; for large ones the returned card is checked and ranked back to k by a count that
goes cell by cell."""
import json, random, itertools, importlib.util, pathlib
from functools import cache
from math import comb

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
card = mod.Solution().card


@cache
def everything(cols, per_row, band):
    """All valid cards, read by columns, in order."""
    cells = [[0, *range(j * band + 1, (j + 1) * band + 1)] for j in range(cols) for _ in range(3)]
    out = []
    for c in itertools.product(*cells):  # already in the right order
        columns = [c[i:i + 3] for i in range(0, 3 * cols, 3)]
        if any(sum(col[r] > 0 for col in columns) != per_row for r in range(3)): continue
        full = [[x for x in col if x] for col in columns]
        if all(f and all(x < y for x, y in zip(f, f[1:])) for f in full): out.append(c)
    return out


def total(cols, per_row, band):
    """The number of valid cards: adds one column after the other and keeps how many numbers each row has."""
    poly = {(0, 0, 0): 1}
    for _ in range(cols):
        new = {}
        for key, ways in poly.items():
            for m in range(1, 8):
                t = tuple(key[r] + (m >> r & 1) for r in range(3))
                if max(t) <= per_row: new[t] = new.get(t, 0) + ways * comb(band, m.bit_count())
        poly = new
    return poly.get((per_row,) * 3, 0)


def rank(rows, cols, per_row, band):
    """1 + the number of valid cards before this one, found cell by cell."""
    flat = [rows[i % 3][i // 3] for i in range(3 * cols)]

    @cache
    def free(i, left, last, some):
        """Valid endings from cell i on; last is the number (in its band) above it in the column, some whether there is one."""
        if i % 3 == 0 and i:
            if not some: return 0
            last, some = 0, False
        if i == 3 * cols: return int(left == (0, 0, 0))
        r = i % 3
        ways = free(i + 1, left, last, some)
        if left[r]:
            less = left[:r] + (left[r] - 1,) + left[r + 1:]
            ways += sum(free(i + 1, less, x, True) for x in range(last + 1, band + 1))
        return ways

    before, left, last, some = 0, (per_row,) * 3, 0, False
    for i, v in enumerate(flat):
        r, j = i % 3, i // 3
        if r == 0: last, some = 0, False
        own = v - j * band if v else 0
        for x in range(own):
            if x == 0: before += free(i + 1, left, last, some)
            elif x > last and left[r]: before += free(i + 1, left[:r] + (left[r] - 1,) + left[r + 1:], x, True)
        if own: left, last, some = left[:r] + (left[r] - 1,) + left[r + 1:], own, True
    return before + 1


def case(id, hidden, cols, per_row, band, k, explanation=None):
    assert 1 <= per_row <= cols <= 9 and per_row <= 5 and 1 <= band <= 10 and 1 <= k <= 9 * 10**15, id
    got = card(cols, per_row, band, k)
    n = total(cols, per_row, band)
    assert n <= 4 * 10**18
    if (band + 1) ** (3 * cols) <= 300000:
        cards = everything(cols, per_row, band)
        assert len(cards) == n
        want = cards[k - 1] if k <= n else None
        assert got == ([] if want is None else [list(want[r::3]) for r in range(3)]), id
    elif k > n: assert got == []
    else:
        assert all(sum(v > 0 for v in row) == per_row for row in got)
        for j, col in enumerate(zip(*got)):
            full = [v for v in col if v]
            assert full and full == sorted(set(full)) and all(j * band < v <= (j + 1) * band for v in full)
        assert rank(got, cols, per_row, band) == k, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "card", "args": [cols, per_row, band, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for c, p, b in [(1, 1, 3), (1, 1, 5), (2, 1, 2), (2, 1, 3), (2, 2, 3), (3, 1, 1), (3, 2, 2), (3, 3, 2), (3, 1, 2), (4, 2, 1)]:
    cards = everything(c, p, b)
    for k in range(1, len(cards) + 2): case("all", True, c, p, b, k)
assert total(2, 1, 2) == 12
most = max(total(c, p, b) for c in range(1, 10) for p in range(1, min(c, 5) + 1) for b in range(1, 11))
assert most == total(9, 5, 10) <= 4 * 10**18
print("real card:", most)

rng = random.Random(134)
T = lambda c, p, b: min(total(c, p, b), 9 * 10**15)
tests = [
    case("s1", False, 2, 1, 2, 4, "Card 4 in the table. Column 0 holds 1 and 2, column 1 only a 3."),
    case("s2", False, 1, 1, 4, 3, "One column and one number in each row: three different numbers that grow downwards. In order: 1 2 3, then 1 2 4, then 1 3 4."),
    case("s3", False, 4, 1, 3, 1, "The card needs a number in each of 4 columns, but has only 3 numbers. There is no valid card."),
    case("h-last", True, 2, 1, 2, 12),
    case("h-beyond", True, 2, 1, 2, 13),
    case("h-three-columns", True, 3, 2, 3, total(3, 2, 3) // 2),
    case("h-full", True, 5, 5, 10, total(5, 5, 10)),
    case("h-full-beyond", True, 5, 5, 10, total(5, 5, 10) + 1),
    case("h-first-real", True, 9, 5, 10, 1),
    case("h-real", True, 9, 5, 10, 8_765_432_109_876_543),
    case("h-real-max", True, 9, 5, 10, 9 * 10**15),
    case("h-one-each", True, 9, 3, 10, rng.randint(1, T(9, 3, 10))),
    case("h-small-band-last", True, 9, 5, 5, total(9, 5, 5)),
    case("h-small-band-beyond", True, 9, 5, 5, total(9, 5, 5) + 1),
]
for i, (c, p, b) in enumerate([(9, 5, 6), (8, 4, 7), (9, 4, 7), (6, 5, 9), (7, 3, 10), (9, 5, 3)]):
    tests.append(case(f"h-rand-{i}", True, c, p, b, rng.randint(T(c, p, b) // 3, T(c, p, b))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
