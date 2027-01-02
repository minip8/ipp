"""Writes tests.json for big-weights-small-batch. Small products come from the definition. A checksum of c = a*b with
weights w is a*(b*w), which needs no product of matrices; small ones are checked against the definition."""
import json, pathlib, random

here = pathlib.Path(__file__).parent
M = 2**32


def product(a, b):
    return [[sum(x * row[j] for x, row in zip(r, b)) % M for j in range(len(b[0]))] for r in a]


def checksums(rows, inner, cols, seed):
    def numbers():
        x = seed
        while True:
            x = (x * 1664525 + 1013904223) % M
            yield x
    nums = numbers()
    a = [[next(nums) for _ in range(inner)] for _ in range(rows)]
    bw, small = [], []
    for _ in range(inner):
        row = [next(nums) for _ in range(cols)]
        bw.append(sum(map(int.__mul__, row, range(1, cols + 1))) % M)
        if rows * inner * cols <= 50000: small.append(row)
    out = [sum(map(int.__mul__, r, bw)) % M for r in a]
    if small: assert out == [sum((j + 1) * v for j, v in enumerate(r)) % M for r in product(a, small)]
    return out


def case(id, calls, explanation=None):
    for m, args in calls:
        rows, inner, cols = args[:3] if m == "checksums" else (len(args[0]), len(args[1]), len(args[1][0]))
        assert 1 <= rows <= 96 and 1 <= inner <= 2048 and 1 <= cols <= 2048
        if m == "product": assert all(len(r) == inner for r in args[0]) and all(len(r) == cols for r in args[1])
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, a in calls],
         "expected": [(product if m == "product" else checksums)(*a) for m, a in calls]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(4)
mat = lambda r, c, hi: [[rng.randint(0, hi) for _ in range(c)] for _ in range(r)]
P, C = "product", "checksums"
tests = [
    case("s1", [(P, [[[1, 2, 0], [0, 1, 3]], [[5, 1], [3, 4], [2, 0]]])], "Row 0 is [1*5 + 2*3 + 0*2, 1*1 + 2*4 + 0*0], row 1 is [0*5 + 1*3 + 3*2, 0*1 + 1*4 + 3*0]."),
    case("s2", [(P, [[[65536, 1]], [[65536, 65537, 3], [7, 0, 5]]])], "65536 * 65536 is 2^32, which counts as 0, so the first number is 7. The second is 2^32 + 65536, which is 65536, and the third 3 * 65536 + 5."),
    case("s3", [(C, [2, 3, 4, 1])], "a and b are filled from seed 1. Each number belongs to one row of c: 1*c[i][0] + 2*c[i][1] + 3*c[i][2] + 4*c[i][3], modulo 2^32."),
    case("h-one-by-one", [(P, [[[2**31 - 1]], [[2**31 - 1]]]), (P, [[[0]], [[9]]])]),
    case("h-thin", [(P, [mat(1, 1, 99), mat(1, 9, 99)]), (P, [mat(7, 1, 99), mat(1, 1, 99)]), (P, [mat(1, 8, 99), mat(8, 1, 99)])]),
    case("h-odd-sizes", [(P, [mat(5, 7, 2**31 - 1), mat(7, 11, 2**31 - 1)]), (P, [mat(13, 3, 2**31 - 1), mat(3, 17, 2**31 - 1)])]),
    case("h-identity", [(P, [[[int(i == j) for j in range(9)] for i in range(9)], mat(9, 9, 2**31 - 1)])]),
    case("h-mid", [(C, [33, 65, 127, 5]), (C, [96, 1, 2048, 6]), (C, [1, 2048, 1, 7]), (C, [31, 100, 200, 8])]),
    case("h-block-edges", [(C, [64, 64, 64, 9]), (C, [65, 129, 257, 10]), (C, [63, 255, 63, 11])]),
    case("h-wide", [(C, [3, 2047, 2048, 12])]),
    case("h-large", [(C, [96, 2048, 2048, 2026])]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
