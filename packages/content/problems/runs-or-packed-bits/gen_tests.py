"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an encoder that looks at the whole column so far and packs with strings of bits."""
import json, random, importlib.util, pathlib
from itertools import groupby

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def packed(vals):
    w = max(len(bin(v)) - 2 for v in vals)
    bits = "".join(format(v, f"0{w}b") for v in reversed(vals))
    bits = bits.zfill((len(bits) + 63) // 64 * 64)
    words = [bits[i:i + 64] for i in range(0, len(bits), 64)][::-1]
    return ["0" + format(len(vals), "031b") + format(w, "032b")] + words


def brute(column, ended):
    """All words that are final once `column` has arrived."""
    runs = [(v, len(list(g))) for v, g in groupby(column)]
    if not ended: runs = runs[:-1]
    groups = [(is_long, list(g)) for is_long, g in groupby(runs, key=lambda r: r[1] >= 8)]
    out = []
    for at, (is_long, group) in enumerate(groups):
        if is_long:
            out += ["1" + format(c, "031b") + format(v, "032b") for v, c in group]
            continue
        vals = [v for v, c in group for _ in range(c)]
        still_open = not ended and at == len(groups) - 1
        for i in range(0, len(vals), 64):
            if len(vals[i:i + 64]) == 64 or not still_open: out += packed(vals[i:i + 64])
    return [format(int(b, 2), "016x") for b in out]


def case(id, hidden, columns, explanation=None, decode=True, check=True):
    """columns: a list of columns, each a list of pushes."""
    o, calls, expected = mod.ColumnCodec(), [], []
    def call(method, *args):
        got = getattr(o, method)(*json.loads(json.dumps(args)))
        calls.append({"method": method, "args": list(args)}); expected.append(got)
        return got
    for pushes in columns:
        words, column = [], []
        for p in pushes:
            words += call("push", p); column += p
            if check: assert words == brute(column, False), id
        words += call("finish")
        assert words == brute(column, True), id
        assert mod.ColumnCodec().decode(words) == column, id
        if decode: call("decode", words)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": calls, "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


def column(rng, n, bits, p_long, longest=40):
    out = []
    for _ in range(n):
        c = rng.randint(8, longest) if rng.random() < p_long else rng.choice([1, 1, 1, 2, 3, 7])
        out += [rng.getrandbits(rng.choice(bits))] * c
    return out[:n]


def split(rng, col, most):
    out, i = [], 0
    while i < len(col):
        k = rng.randint(1, most); out.append(col[i:i + k]); i += k
    return out


rng = random.Random(51)
top = 2**32 - 1
tests = [
    case("s1", False, [[[5] * 5, [5, 5, 5, 1, 2], [3]]],
         "The run of eight 5s goes on across two calls and is written when the 1 arrives. 1, 2 and 3 need 2 bits each: 1 + (2 << 2) + (3 << 4) = 57 = 0x39."),
    case("s2", False, [[[9] * 7, [4]], [[0, 0]]],
         "Seven 9s are a short run, so they share a packed block with the 4: eight values of 4 bits, seven times 9 and then 4 on top. The second column has two zeros, which still take 1 bit each."),
    case("s3", False, [[[top, 1, top], [7] * 9, [6]]],
         "The first three values need 32 bits each, so they fill one word and half of the next. Their block is written together with the run of nine 7s, when the 6 ends that run."),
    case("h-empty", True, [[], [[]], [[], [3], []]]),
    case("h-full-width", True, [[[top] * 8 + [0] * 8 + [top] * 7 + [0] + [top, 2**31, 2**31 - 1]]]),
    case("h-block-of-64", True, [[list(range(64)), [0]], [list(range(65))], [list(range(63)), [5] * 8]]),
    case("h-block-full-inside-run", True, [[list(range(60)), [9] * 7, [1]], [list(range(57)), [99] * 7, [3] * 8, [2]]]),
    case("h-block-full-before-long-run", True, [[list(range(64)), [7] * 20, list(range(64))]]),
    case("h-straddle", True, [[[i * 37 % 8192 for i in range(64)]], [[i * 1234567 % 2**31 for i in range(61)]], [[i % 32 for i in range(50)]]]),
    case("h-one-by-one", True, [[[v] for v in column(rng, 150, [1, 3], 0.25, 12)]]),
]
for i, (n, bits, p, most) in enumerate([(60, [1], 0.3, 9), (200, [1, 5, 11], 0.15, 30), (400, [17, 32], 0.03, 50), (600, [1, 2], 0.01, 100), (600, list(range(1, 33)), 0.1, 200)]):
    tests.append(case(f"h-rand-{i}", True, [split(rng, column(rng, n, bits, p), most) for _ in range(2)]))
tests.append(case("h-long-run", True, [[[3] * 9000, [4]]], decode=False))
tests.append(case("h-large", True, [[column(rng, 9000, [4, 7], 0.02)] + [[v] for v in column(rng, 1200, [3], 0.02)]], decode=False, check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
