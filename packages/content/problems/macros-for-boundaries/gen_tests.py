"""Regenerates tests.json deterministically. C++ only: the expected values are computed with division, and
small ones are checked by search."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
TOP = 2**52


def up(x, a):
    assert 0 <= x <= TOP and 1 <= a <= 2**30 and a & (a - 1) == 0
    r = -(-x // a) * a
    if x < 2000 and a < 2000:
        assert r == next(m for m in range(x, x + a) if m % a == 0)
    return r


def down(x, a):
    assert 0 <= x <= TOP and 1 <= a <= 2**30 and a & (a - 1) == 0
    return x // a * a


def call(method, *args):
    if method == "up": return up(*args)
    if method == "down": return down(*args)
    if method == "upOfChoice":
        big, x, y, k = args
        assert 0 <= k <= 30
        return up(x if big else y, 2**k)
    if method == "downOfUnion":
        x, y, k = args
        assert 0 <= k <= 30
        return down(x | y, 2**k)
    if method == "gap": return up(*args) - down(*args)
    if method == "unused":
        total, x, a = args
        r = total - 2 * up(x, a)
        assert 0 <= total <= TOP and r >= 0
        return r
    return [1, 1]


def case(id, calls, explanation=None):
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": m, "args": a} for m, *a in calls], "expected": [call(*c) for c in calls]}
    if explanation:
        t["explanation"] = explanation
    return t


def rand(rng, k, top, shifts):
    out = []
    for _ in range(k):
        x, y, s = rng.randint(0, top), rng.randint(0, top), rng.choice(shifts)
        out += [("up", x, 2**s), ("down", x, 2**s), ("upOfChoice", rng.random() < 0.5, x, y, s), ("downOfUnion", x, y, s), ("gap", x, 2**s)]
        if 2 * up(x, 2**s) <= TOP:
            out.append(("unused", rng.randint(2 * up(x, 2**s), TOP), x, 2**s))
    return out


rng = random.Random(5)
tests = [
    case("s1", [("up", 21, 16), ("up", 32, 16), ("down", 21, 16), ("down", 32, 16), ("up", 0, 8)],
         "21 lies between 16 and 32. 32 and 0 are multiples already, so they stay."),
    case("s2", [("upOfChoice", True, 9, 70, 2), ("upOfChoice", False, 9, 70, 2), ("downOfUnion", 9, 20, 3), ("unused", 100, 9, 4), ("gap", 9, 4)],
         "9 goes up to 12 and 70 up to 72. 9 | 20 is 29, which goes down to 24. 100 - 2 * 12 is 76, and 12 - 8 is 4."),
    case("s3", [("down", 5_000_000_021, 16), ("up", 5_000_000_021, 16), ("evaluations",)],
         "x has more than 32 bits. The function next is called once by each of the two macros."),
    case("h-alignment-one", [(m, x, 1) for m in ("up", "down", "gap") for x in (0, 1, 7, 2**33 + 1)]),
    case("h-around-multiples", [(m, 64 * q + d, 64) for m in ("up", "down", "gap") for q in (1, 5, 2**30) for d in (-1, 0, 1)]),
    case("h-wide-x", [(m, x, a) for m in ("up", "down") for x in (2**32, 2**32 - 1, 2**32 + 1, 2**40 + 5, TOP) for a in (1, 8, 4096, 2**30)]),
    case("h-largest-alignment", [("upOfChoice", b, 2**30 + 1, 2**45 + 3, 30) for b in (True, False)] + [("downOfUnion", 2**45, 2**30 + 5, 30), ("gap", 7, 2**30), ("unused", 2**33, 2**30 + 1, 2**30)]),
    case("h-evaluations", [("evaluations",)]),
    case("h-random-small", rand(rng, 40, 300, range(8))),
    case("h-random-32-bit", rand(rng, 40, 2**32, range(31))),
    case("h-random-wide", rand(rng, 60, TOP, range(31))),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
