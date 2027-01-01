"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the statement's formulas in exact fractions (Python's round takes halves to even). Also
checks the error bound in the notes and that plain floating point fails a test."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def formulas(observed, calls, number):
    channels, out = [], []
    for samples in observed:
        lo, hi = min(samples + [0]), max(samples + [0])
        s = number(hi - lo) / 255 if hi > lo else number(1)
        channels.append((lo, hi, s, round(-128 - lo / s) if hi > lo else 0))
    for method, *args in calls:
        if method == "zeroPoints":
            out.append([z for *_, z in channels]); continue
        lo, hi, s, z = channels[args[0]]
        if method == "dequantize": out.append([round((q - z) * s) for q in args[1]]); continue
        codes = [max(-128, min(127, round(v / s) + z)) for v in args[1]]
        if number is Fraction:
            assert all(abs((q - z) * s - v) <= s / 2 for v, q in zip(args[1], codes) if lo <= v <= hi and hi > lo)
        out.append(codes)
    return out


float_fails = 0


def case(id, hidden, observed, calls, explanation=None):
    global float_fails
    o = mod.Quantizer([list(r) for r in observed])
    got = [getattr(o, m)(*[list(a) if isinstance(a, list) else a for a in args]) for m, *args in calls]
    assert got == formulas(observed, calls, Fraction), id
    assert all(-2**31 <= v < 2**31 for row in got for v in row), id
    float_fails += got != formulas(observed, calls, float)
    t = {"id": id, "hidden": hidden, "ctorArgs": [observed], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, channels, samples, top, calls, size):
    observed = [[rng.randint(-top, top) for _ in range(rng.randint(0, samples))] for _ in range(channels)]
    ops = [("zeroPoints",)]
    for _ in range(calls):
        c = rng.randrange(channels)
        if rng.random() < 0.6: ops.append(("quantize", c, [rng.randint(-top * 5 // 4, top * 5 // 4) for _ in range(size)]))
        else: ops.append(("dequantize", c, [rng.randint(-128, 127) for _ in range(size)]))
    return observed, ops


ALL = list(range(-128, 128))
M = 10**9
rng = random.Random(630)
tests = [
    case("s1", False, [[-100, 30, 410], []],
         [("zeroPoints",), ("quantize", 0, [0, 5, 7]), ("quantize", 0, [1000, -101]), ("dequantize", 0, [-78, -74]), ("quantize", 1, [3, 200])],
         "Channel 0 has s = 2 and z = -128 + 50 = -78. Channel 1 has no samples, so s = 1 and z = 0. Values beyond the last code are cut to 127 or -128."),
    case("s2", False, [[20, 51]], [("zeroPoints",), ("quantize", 0, [0, 20, 51, -4]), ("dequantize", 0, [-128, -28, 0, 127])],
         "No sample is below 0, so lo = 0, s = 51 / 255 = 1/5 and z = -128. The value 20 is 100 steps above 0. Code 0 stands for 128 / 5 = 25.6, which rounds to 26."),
    case("s3", False, [[-765, -3]], [("zeroPoints",), ("quantize", 0, [0, -3, -4, -5, -765]), ("dequantize", 0, [127, 126, -128])],
         "No sample is above 0, so hi = 0, s = 3 and z = -128 + 255 = 127. -4 / 3 rounds to -1 and -5 / 3 rounds to -2."),
    case("h-zeros", True, [[0, 0, 0], [0], []], [("zeroPoints",), ("quantize", 0, [-129, -128, 0, 127, 128]), ("dequantize", 2, [-128, 0, 127])]),
    case("h-constant", True, [[5, 5, 5], [-5, -5], [1], [-1]], [("zeroPoints",)] + [("quantize", c, [-5, -1, 0, 1, 5]) for c in range(4)]
         + [("dequantize", c, [-128, -1, 0, 127]) for c in range(4)]),
    case("h-empty-calls", True, [[-3, 9]], [("quantize", 0, []), ("dequantize", 0, []), ("zeroPoints",)]),
    case("h-zero-point-ties", True, [[-a, b] for a, b in [(1, 1), (1, 509), (3, 507), (101, 409), (203, 307), (509, 1), (5, 5)]],
         [("zeroPoints",)] + [("quantize", c, [-509, -101, -1, 0, 1, 101, 509]) for c in range(7)]),
    case("h-value-ties", True, [[-510, 1020], [-7 * 255, 7 * 255], [0, 510 * 11]],
         [("quantize", 0, [3 * v for v in range(-180, 350, 7)]), ("quantize", 1, [7 * v for v in range(-260, 260, 9)]),
          ("quantize", 2, [11 * v for v in range(-5, 520, 8)])]),
    case("h-uneven-scales", True, [[0, 70], [0, 90], [0, 1122], [-33, 33], [-35, 35], [-63, 7]],
         [("zeroPoints",), ("quantize", 0, list(range(0, 71, 7))), ("quantize", 1, list(range(0, 91, 3))), ("quantize", 2, list(range(0, 1123, 11)))]
         + [("quantize", c, list(range(-35, 36, 7)) + [-33, -11, 11, 33]) for c in range(3, 6)]),
    case("h-read-back-ties", True, [[-51, 51 * 2 + 102], [-85, 170 + 127]], [("dequantize", 0, ALL), ("dequantize", 1, ALL)]),
    case("h-extremes", True, [[-M, M], [M], [-M], [1 - M, M]],
         [("zeroPoints",)] + [("quantize", c, [-M, -M + 1, -1, 0, 1, M - 1, M]) for c in range(4)]
         + [("dequantize", c, [-128, -127, -1, 0, 1, 126, 127]) for c in range(4)]),
    case("h-outlier", True, [[3, -2, 5, 1, 4, -1, 900000]], [("quantize", 0, [3, -2, 5, 1, 4, -1, 900000, 1764, 1765, 1766]), ("dequantize", 0, ALL)]),
    case("h-fine-steps", True, [[-2, 3], [0, 17]], [("quantize", 0, list(range(-5, 6))), ("dequantize", 0, ALL), ("quantize", 1, list(range(-1, 20))), ("dequantize", 1, ALL)]),
]
for i, a in enumerate([(3, 4, 20, 10, 8), (8, 6, 255, 30, 10), (20, 10, 10**4, 40, 12), (30, 5, M, 40, 15)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 300, 12, M, 60, 120)))
assert float_fails
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests;", float_fails, "fail with floats")
