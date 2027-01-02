"""Regenerates tests.json deterministically. C++ only: the expected values come from a second parser that
works on Python bytes and from a printer over tagged Python values."""
import json, random, pathlib

here = pathlib.Path(__file__).parent


def parse(hexed):
    data, out = bytes.fromhex(hexed), []
    assert len(data) <= 20_000
    rest, status = data, "Ok"
    while rest:
        head, body = rest[:5], rest[5:]
        n = int.from_bytes(head[1:], "little")
        if len(head) < 5: status = "Truncated"
        elif n > 1000: status = "TooLong"
        elif len(body[:n]) < n: status = "Truncated"
        if status != "Ok": break
        out.append(f"{head[0]} {body[:n].hex()}")
        rest = body[n:]
    return [f"{status} {len(data) - len(rest)}"] + out


def seq(items): return "[" + ", ".join(items) + "]"
def text(s): return f'"{s}"'
def flag(b): return "true" if b else "false"


PRINT = {
    "single": lambda n, s: [str(n), text(s)],
    "numbers": lambda v: seq(map(str, v)),
    "flags": lambda v: seq(flag(x != 0) for x in v),
    "letters": lambda s: seq(f"'{c}'" for c in s),
    "words": lambda w: seq(map(text, sorted(set(w)))),
    "grid": lambda g: seq(seq(map(str, r)) for r in g),
    "window": lambda v: seq(map(str, v)),
    "positions": lambda w: "{" + ", ".join(f"{text(k)}: {seq(str(i) for i, x in enumerate(w) if x == k)}" for k in sorted(set(w))) + "}",
    "pairs": lambda n, s: seq(f"({a}, {text(b)})" for a, b in zip(n, s, strict=True)),
    "ledger": lambda s, n: "{" + ", ".join(f"{text(a)}: ({b}, {flag(b >= 0)})" for a, b in zip(s, n, strict=True)) + "}",
    "parse": parse,
}


def case(id, calls, explanation=None):
    for m, *a in calls:
        assert all(len(x) <= 2000 for x in a if isinstance(x, list)), id
        if m == "window": assert all(0 <= x <= 255 for x in a[0])
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": m, "args": a} for m, *a in calls], "expected": [PRINT[m](*a) for m, *a in calls]}
    if explanation:
        t["explanation"] = explanation
    return t


def rec(kind, payload, length=None):
    return (bytes([kind]) + (len(payload) if length is None else length).to_bytes(4, "little") + payload).hex()


def rand_parse(rng, count):
    out = []
    for _ in range(count):
        s = "".join(rec(rng.randrange(256), rng.randbytes(rng.choice([0, 1, 3, rng.randrange(40)]))) for _ in range(rng.randint(0, 6)))
        r = rng.random()
        if r < 0.5 and s: s = s[:2 * rng.randrange(len(s) // 2 + 1)]
        elif r < 0.7: s += rec(3, rng.randbytes(8), rng.choice([9, 1000, 1001, 2**24, 2**31, 2**32 - 1, 2**32 - 5, 2**32 - 13]))
        out.append(("parse", s))
    return out


rng = random.Random(255)
word = lambda: "".join(rng.choice("abcde xyz,:") for _ in range(rng.randint(0, 5)))
small = lambda n: [rng.randint(-10**9, 10**9) for _ in range(n)]
A = b"abc"
tests = [
    case("s1", [("parse", rec(7, A) + rec(9, b"") + "01"), ("parse", "")],
         "Two complete records take 8 + 5 bytes. The one byte after them is not a whole header. An empty buffer is fine and has no records."),
    case("s2", [("positions", ["tea", "milk", "tea"]), ("grid", [[1, 2], [], [-3]]), ("letters", "ok"), ("single", -5, "a b")],
         "A map in braces with lists as values, a list of lists, characters in single quotes and text in double quotes."),
    case("s3", [("parse", rec(1, A) + rec(2, A, 1001)), ("parse", rec(1, A, 4)), ("ledger", ["rent", "gift"], [-90, 20])],
         "1001 is over the limit, so that record is too long although its payload is missing as well. In the second buffer one byte of the payload is missing. The map class keeps its own order."),
    case("h-every-cut", [("parse", (rec(200, b"\x80\xff\x00\x01") + rec(0, b"z" * 7))[:2 * k]) for k in range(22)]),
    case("h-lengths", [("parse", rec(5, b"\x00" * n)) for n in (999, 1000, 1001)] + [("parse", rec(5, b"q" * 10, n)) for n in
         (10, 9, 11, 256, 1000, 1001, 65536, 2**24, 2**31 - 1, 2**31, 2**31 + 3, 2**32 - 1, 2**32 - 5, 2**32 - 15)]),
    case("h-after-good-ones", [("parse", rec(1, A) * 3 + rec(5, b"", n)) for n in (1, 1000, 1001, 2**32 - 29, 2**32 - 24, 2**32 - 1)]),
    case("h-empty-containers", [("numbers", []), ("flags", []), ("letters", ""), ("words", []), ("grid", []), ("grid", [[]]), ("grid", [[], []]), ("window", []), ("positions", []), ("pairs", [], []), ("ledger", [], []), ("single", 0, "")]),
    case("h-one-item", [("numbers", [7]), ("flags", [0]), ("letters", "'"), ("words", ["a"]), ("window", [65]), ("positions", [""]), ("pairs", [1], ["x"]), ("ledger", ["y"], [0])]),
    case("h-small-types", [("window", [0, 9, 48, 97, 127, 128, 255]), ("flags", [1, 0, 2, -1, 0]), ("letters", "a 1,"), ("single", -2**31, "[1, 2]"), ("single", 2**31 - 1, "true")]),
    case("h-nested", [("pairs", [3, -4, 3], ["b", "", "a, b"]), ("words", ["pear", "fig", "pear", "apple"]), ("ledger", ["z", "a", "z"], [5, -5, 0]), ("positions", ["b", "a", "b", "b", "a"])]),
    case("h-random-parse-1", rand_parse(rng, 60)),
    case("h-random-parse-2", rand_parse(rng, 150)),
    case("h-random-print", [c for _ in range(15) for c in [("numbers", small(rng.randint(0, 6))), ("grid", [small(rng.randint(0, 4)) for _ in range(rng.randint(0, 4))]),
         ("words", [word() for _ in range(rng.randint(0, 6))]), ("positions", [rng.choice("abc") for _ in range(rng.randint(0, 8))]), ("pairs", small(3), [word() for _ in range(3)]), ("ledger", [word() for _ in range(3)], small(3))]]),
    case("h-large", [("parse", "".join(rec(i % 256, rng.randbytes(i % 90)) for i in range(400))), ("parse", rec(1, b"\x11" * 1000) * 19 + rec(2, b"", 1)),
         ("numbers", list(range(2000))), ("positions", [f"w{i % 300}" for i in range(2000)])]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
