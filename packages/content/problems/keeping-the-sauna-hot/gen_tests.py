"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against a
second version that works with strings of bits, fractions and the whole history of frames."""
import json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(first, width, table, cold, hot, steady, frames):
    out, history, state, last = [], [], 0, 0  # history since the last change of state
    for f in frames:
        bits = "".join(format(b, "08b")[::-1] for b in f)[first:first + width]
        r = sum(2**i for i, b in enumerate(bits[:-1]) if b == "1") - (2 ** (width - 1) if bits[-1] == "1" else 0)
        broken = bits == "0" * (width - 1) + "1"
        if not broken:
            last = None
            if r < table[0][0]: last = table[0][1]
            if r > table[-1][0]: last = table[-1][1]
            for x, t in table:
                if x == r: last = t
            for (a, s), (b, t) in zip(table, table[1:]):
                if a < r < b: last = math.floor(s + Fraction(t - s, b - a) * (r - a))
        history.append((broken, last))
        recent = history[-steady:]
        if len(recent) == steady:
            good = not any(b for b, _ in recent)
            new = state
            if state != 2 and all(b for b, _ in recent): new = 2
            elif state == 2 and good: new = 0
            elif state == 0 and good and all(t < cold for _, t in recent): new = 1
            elif state == 1 and good and all(t > hot for _, t in recent): new = 0
            if new != state: state, history = new, []
        out.append([last, state])
    return out


def pack(rng, first, width, r):
    """A frame with reading r; the other bits are random, or 0 without rng."""
    word = rng.getrandbits(64) if rng else 0
    mask = (2**width - 1) << first
    word = word & ~mask | (r % 2**width) << first
    return [word >> 8 * i & 255 for i in range(8)]


def case(id, ctor, frames, explanation=None):
    first, width, table, cold, hot, steady = ctor
    assert 2 <= width <= 16 and 0 <= first and first + width <= 64 and 1 <= steady <= 100 and len(frames) <= 2000, id
    assert 1 <= len(table) <= 1000 and all(-10**5 <= v <= 10**5 for p in table for v in p), id
    assert all(p[0] < q[0] for p, q in zip(table, table[1:])) and -10**5 <= cold <= hot <= 10**5, id
    assert all(len(f) == 8 and all(0 <= b <= 255 for b in f) for f in frames), id
    stove = mod.SaunaStove(*ctor)
    expected = [stove.frame(f) for f in frames]
    assert expected == brute(*ctor, frames), id
    states[id] = {s for _, s in expected}
    t = {"id": id, "hidden": explanation is None, "ctorArgs": ctor, "calls": [{"method": "frame", "args": [f]} for f in frames], "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


states = {}


def readings(id, ctor, rs, rng=None, explanation=None):
    low, high = -2 ** (ctor[1] - 1), 2 ** (ctor[1] - 1) - 1
    assert all(low <= r <= high for r in rs), id
    return case(id, ctor, [pack(rng, ctor[0], ctor[1], r) for r in rs], explanation)


def rand(rng, n, points, width, steady):
    low, high = -2 ** (width - 1), 2 ** (width - 1) - 1
    table = [[r, 0] for r in sorted(rng.sample(range(low + 1, high + 1), min(points, high - low)))]
    t = rng.randint(-50, 50)
    for p in table:
        p[1] = t
        t += rng.randint(-20, 60)
    ts = sorted(p[1] for p in table)
    cold, hot = sorted((rng.choice(ts), rng.choice(ts)))
    rs = []
    while len(rs) < n:  # runs of similar readings, so that the state changes now and then
        base, broken = rng.randint(low + 1, high), rng.random() < 0.25
        for _ in range(rng.randint(1, 2 * steady + 1)):
            r = low if broken else max(low + 1, min(high, base + rng.randint(-2, 2)))
            rs.append(r)
    return [rng.randint(0, 64 - width), width, table, cold, hot, steady], rs[:n]


rng = random.Random(669)
T = [[0, 20], [100, 90]]
B = -128
tests = [
    readings("s1", [4, 8, T, 60, 80, 2], [35, 35, B, -1],
             explanation="The line gives 44.5 for 35, rounded down. The stove goes on with the second cold frame. A broken frame keeps the last temperature, and -1 is below the first point."),
    readings("s2", [0, 8, T, 60, 80, 2], [30, 60, 30, 30, 90, 90],
             explanation="60 gives 62, which is not cold, so the first two cold frames that follow each other are the third and the fourth. At the end two hot frames turn the stove off."),
    readings("s3", [0, 8, T, 60, 80, 2], [B, 30, B, B, 30, 90, B],
             explanation="Only the third and fourth frames are two broken ones in a row: fault. The next two are good, whatever their temperature, so the state is off again."),
    readings("h-one-steady", [56, 8, T, 60, 80, 1], [57, 58, 85, 86, 87, B, B, 0, 0, 127, -127, 57], rng),
    readings("h-at-the-borders", [10, 9, [[-100, -50], [100, 150]], 0, 50, 2], [-51, -50, -51, -51, 0, 1, 0, 1, 1, -50, -50, -51, 0, -51, -51], rng),
    readings("h-falling-line", [3, 12, [[-1000, 100], [-10, 97], [0, 90], [7, -90], [2000, -101]], -5, 5, 2], [-999, -500, -11, -9, -1, 1, 2, 3, 4, 5, 6, 8, 1000, 1999, 2000, 2047, -2047, 0], rng),
    readings("h-one-point", [0, 2, [[1, 7]], 8, 8, 3], [-1, 0, 1, -2, -2, 0, -2, -2, -2, 1, 1, 0, 1], rng),
    readings("h-across-all-bytes", [25, 16, [[-32767, -100_000], [32767, 100_000]], -5, 5, 2], [-32767, 32767, 0, 1, -1, 2, 2, -2, -2, -32768, -32768, 12345, -12345], rng),
    readings("h-cold-then-broken", [8, 8, T, 60, 80, 3], [0, 0, B, 0, 0, B, B, 0, 0, 0, B, B, 0, B, B, B, 0, 0, B, 0, 0, 0, 0, 0, 0], rng),
    readings("h-wide-table", [1, 16, [[-100_000, -90], [100_000, 91]], -1, 1, 1], [0, 1, 1000, 1200, 32767, -32767, -1, -32768], rng),
    readings("h-long-steady", [48, 16, [[0, 0], [1000, 1000]], 500, 600, 100], [1] * 99 + [501] + [499] * 100 + [700] * 99 + [-32768] * 100 + [5] * 199 + [5] * 2, rng),
]
for i, (n, points, width, steady) in enumerate([(60, 3, 4, 1), (200, 5, 8, 2), (400, 20, 10, 3), (600, 100, 12, 5)]):
    tests.append(readings(f"h-random-{i}", *rand(rng, n, points, width, steady), rng))
tests.append(readings("h-large", *rand(rng, 2000, 1000, 16, 4), rng))
assert sum(s == {0, 1, 2} for s in states.values()) >= 6, states
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
