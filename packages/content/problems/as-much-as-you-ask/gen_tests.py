"""Regenerates tests.json deterministically from the Python reference solution run through
harness.py, cross-checked against positions in the fully known log."""
import json, random, pathlib, time

here = pathlib.Path(__file__).parent
env = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), env)


def brute(text, times, size, calls):
    log = text * times
    at, fetched, out = 0, 0, []
    for method, args in calls:
        if method == "fetches":
            out.append(fetched)
            continue
        last = ""
        for _ in range(args[1] if method == "readMany" else 1):
            n = args[0]
            last = log[at:at + n]
            # Past the end every chunk is needed, with the short one that closes the log.
            fetched = max(fetched, len(log) // size + 1 if at + n > len(log) else -(-(at + n) // size))
            at += len(last)
        out.append(last)
    return out


def case(id, hidden, text, times, size, calls, explanation=None):
    assert 0 <= len(text) <= 1000 and (text == "" or text.isascii() and text.isalpha() and text.islower()), id
    assert 1 <= times <= 1000 and 1 <= size <= 10**6 and len(text) * times // size + 1 <= 2 * 10**5, id
    assert all(0 <= a[0] <= 10**9 for m, a in calls if m != "fetches"), id
    assert all(a[1] >= 1 for m, a in calls if m == "readMany"), id
    assert sum(a[1] if m == "readMany" else m == "read" for m, a in calls) <= 2 * 10**5, id
    t0 = time.perf_counter()
    o = env["ReaderCheck"](text, times, size)
    got = [getattr(o, m)(*a) for m, a in calls]
    took = time.perf_counter() - t0
    if took > 0.02: print(id, round(took, 3), "s")
    assert got == brute(text, times, size, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [text, times, size], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


C = ("fetches", [])
def R(n): return ("read", [n])
def M(n, k): return ("readMany", [n, k])


def word(rng, n): return "".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(n))


def rand(rng, length, times, size, ops, most):
    calls = []
    for _ in range(ops):
        x = rng.random()
        calls.append(C if x < 0.3 else M(rng.randint(0, most), rng.randint(1, 4)) if x < 0.4 else R(rng.randint(0, most)))
    return word(rng, length), times, size, calls + [C]


rng = random.Random(158)
tests = [
    case("s1", False, "windcalmrain", 1, 5, [C, R(3), R(1), C, R(7), C, R(4), R(4), C],
         'The chunks are "windc", "almra" and "in". The read of 7 takes "c", all of "almra" and "i", which needs all three chunks.'),
    case("s2", False, "foggy", 2, 5, [R(5), C, R(0), C, R(5), C, R(1), C, R(1), C],
         'After the two reads of 5 the log is used up, but both chunks were full, so nothing has shown yet that it is finished. The next read has to fetch the empty last chunk.'),
    case("s3", False, "gale", 3, 100, [M(5, 2), C, R(1000000000), R(2), C],
         'The log "galegalegale" fits into one chunk. The second read of 5 returns "alega", and only "le" is left.'),
    case("h-empty", True, "", 7, 3, [C, R(0), C, R(5), C, R(5), R(0), C]),
    case("h-size-one", True, "abcdef", 1, 1, [R(2), C, R(3), C, R(1), C, R(1), C, R(1), C]),
    case("h-short-last", True, "abcdefg", 1, 4, [R(7), C, R(1), C]),
    case("h-short-last-ahead", True, "abcdefg", 1, 4, [R(5), C, R(1), C, R(1), C, R(3), C]),
    case("h-exact", True, "abcdefgh", 1, 4, [R(8), C, R(0), C, R(8), C, R(8), C]),
    case("h-past-end-at-once", True, "abcdefgh", 1, 4, [R(9), C, R(1), C]),
    case("h-never-read", True, "abc", 2, 2, [C, C]),
    case("h-aligned", True, "abcdefghijkl", 2, 3, [c for _ in range(9) for c in (R(3), C)]),
]
for i, a in enumerate([(10, 2, 3, 15, 4), (40, 1, 7, 30, 5), (100, 3, 16, 60, 20), (200, 5, 1, 80, 40), (300, 10, 64, 150, 60), (1000, 20, 999, 400, 120)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
text = word(rng, 1000)
tests += [
    # Small reads from one long chunk: cutting the front off the stored string copies it every time.
    case("h-large-chunk", True, text, 1000, 10**6, [M(1, 99998), C, R(5), M(3, 99990), C, R(7), C]),
    case("h-large-read", True, text, 199, 1, [R(3), C, M(99, 2000), C, R(4), R(996), R(1), C]),
    case("h-large-span", True, text, 1000, 6, [M(999, 1000), C, R(995), C, R(10), C, R(10), C]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
# The slowest input allowed: 2 * 10^5 reads and as many chunks.
case("worst", True, text, 1000, 6, [M(5, 199999), C])
case("worst-one-read", True, text, 199, 1, [M(1, 198999), C])
