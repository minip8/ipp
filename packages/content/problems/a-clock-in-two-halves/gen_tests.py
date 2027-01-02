"""Regenerates tests.json deterministically. Every correct answer gives 0, so the work is in the clocks:
each is checked against the promises of the statement, for four correct solutions, and the
typical wrong ones must be caught."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
TURN = 2**32


def load(name):
    ns = {}
    exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), ns)
    if name: ns["Solution"] = name
    return ns["ClockCheck"]()


class ThreeReads:
    def readTime(self, h, l):
        a, low, b = h(), l(), h()
        return a << 32 | low if a == b else b << 32


class OnceMore:
    def readTime(self, h, l):
        a, low, b = h(), l(), h()
        return a << 32 | low if a == b else b << 32 | l()


class LowTwice:
    def readTime(self, h, l):
        while True:
            a, high, b = l(), h(), l()
            if b >= a: return high << 32 | b


class OldLow:
    def readTime(self, h, l):
        a, low, b = h(), l(), h()
        return b << 32 | low


class GuessFromLow:
    def readTime(self, h, l):  # right as long as no interrupt is longer than half a turn
        a, low, b = h(), l(), h()
        return (b if low < 2**31 else a) << 32 | low


class HighLow:
    def readTime(self, h, l):
        return h() << 32 | l()


class LowHigh:
    def readTime(self, h, l):
        low = l()
        return h() << 32 | low


right = [load(c) for c in (None, ThreeReads, OnceMore, LowTwice)]
wrong = [load(c) for c in (HighLow, LowHigh, OldLow, GuessFromLow)]
caught = [0] * len(wrong)


def turns(start, ticks):
    """How many pauses between two reads change the upper half, over 20 reads."""
    now, n = start, 0
    for i in range(20):
        new = now + (ticks[i] if i < len(ticks) else 1)
        n += i > 0 and new // TURN != now // TURN
        now = new
    assert now < 2**64
    return n


def case(id, clocks, explanation=None):
    for high, low, ticks in clocks:
        assert 0 <= high < 2**31 and 0 <= low < TURN and len(ticks) <= 30 and all(0 <= t <= 2**34 for t in ticks), id
        assert turns(high * TURN + low, ticks) <= 5, id
        assert all(c.timeOutsideCall(high, low, list(ticks)) == 0 for c in right), id
        for i, c in enumerate(wrong):
            caught[i] += c.timeOutsideCall(high, low, list(ticks)) != 0
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "timeOutsideCall", "args": [h, l, t]} for h, l, t in clocks], "expected": [0] * len(clocks)}
    if explanation:
        t["explanation"] = explanation
    return t


def near(rng, count):
    """Few ticks between reads, close to where the lower half runs over."""
    return [(rng.randrange(2**31), TURN - rng.randint(1, 12), [rng.randint(0, 5) for _ in range(20)]) for _ in range(count)]


def interrupted(rng, count):
    out = []
    while len(out) < count:
        ticks = [rng.randint(0, 9) for _ in range(20)]
        for _ in range(rng.randint(1, 4)):
            ticks[rng.randrange(7)] = rng.choice([rng.randint(0, TURN), TURN, TURN + rng.randint(1, 50), 3 * TURN - 1, rng.randint(0, 2**34)])
        clock = rng.randrange(2**31), rng.choice([rng.randrange(TURN), TURN - 2, 0]), ticks
        if turns(clock[0] * TURN + clock[1], ticks) <= 5:
            out.append(clock)
    return out


rng = random.Random(642)
M = TURN - 1
tests = [
    case("s1", [(1, M - 1, [1, 1, 1, 1])],
         "The counter starts two ticks before the lower half runs over, and one tick passes before each read. The counter had the returned value during the call, so the result is 0."),
    case("s2", [(0, 5, [3, 3, 3]), (7, 3_000_000_000, [])],
         "The lower half does not run over during these calls. In the second clock it needs all its 32 bits."),
    case("s3", [(4, 100, [2, TURN + 10, 2, 2])],
         "An interrupt between the first two reads lasts longer than one full turn of the lower half. The value must still be from the time of the call."),
    case("h-runs-over-at-each-read", [(h, TURN - k, [1] * 20) for h in (0, 1, M // 2) for k in range(1, 9)]),
    case("h-still-clock", [(h, l, [0] * 20) for h in (0, 2**31 - 1) for l in (0, 1, 2**31, M)]),
    case("h-runs-over-twice", [(3, TURN - 2, [1, 1, 1, M, 1, 1]), (3, TURN - 2, [0, 5, 0, TURN, 0, 0]), (9, 50, [1, TURN, 1, TURN, 1, TURN, 1])]),
    case("h-exact-turns", [(5, 77, [0] * i + [TURN] + [0] * 5) for i in range(7)] + [(5, 77, [0] * i + [TURN, 0, TURN, 0, TURN]) for i in range(5)]),
    case("h-five-in-a-row", [(8, M - 50, [0] + [TURN] * 5), (8, M, [0] + [TURN + 7] * 5), (8, 1, [0] + [2**34] * 5), (8, M, [1, 0] + [TURN - 1] * 5)]),
    case("h-long-before-the-first-read", [(0, 0, [2**34]), (6, M, [2**34, 1, 1]), (6, M, [1, 0, 0])]),
    case("h-random-near", near(rng, 80)),
    case("h-random-interrupts-1", interrupted(rng, 100)),
    case("h-random-interrupts-2", interrupted(rng, 150)),
]
assert min(caught) >= 5, caught
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests; caught", caught)
