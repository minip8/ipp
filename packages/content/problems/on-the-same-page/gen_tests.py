"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against division, and for short reads against the set of pages of all bytes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
TOP = 9 * 10**15

def brute(size, calls):
    out = []
    for name, x, y in calls:
        if name == "samePage": out.append(x // size == y // size)
        elif y <= 2000: out.append(len({i // size for i in range(x, x + y)}))
        else:  # the page of the first byte, and every page start among the other bytes
            out.append(1 + (x + y - 1) // size - x // size)
    return out


def case(id, hidden, size, calls, explanation=None):
    assert size in [2**k for k in range(53)] and len(calls) <= 2000
    for name, x, y in calls:
        assert 0 <= x <= TOP and 0 <= y <= TOP
        if name == "pagesTouched": assert y >= 1 and x + y <= TOP
    o = mod.Pages(size)
    got = [getattr(o, name)(x, y) for name, x, y in calls]
    assert got == brute(size, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [size], "calls": [{"method": name, "args": [x, y]} for name, x, y in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


S, T = "samePage", "pagesTouched"

def edges(size):
    """Addresses and reads around page boundaries, low and high in memory."""
    calls = []
    for page in (1, 2, 3, TOP // size - 1):
        at = page * size
        if not size <= at <= TOP - 2 * size: continue
        calls += [(S, at - 1, at), (S, at, at - 1), (S, at, at + size - 1), (S, at, at + size), (S, at - size, at - 1), (S, 0, at),
                  (T, at, size), (T, at, size + 1), (T, at - 1, 1), (T, at - 1, 2), (T, at - 1, size + 1), (T, at - 1, size + 2)]
    return calls


def rand(rng, size, n):
    calls = []
    for _ in range(n):
        a = rng.choice([rng.randrange(min(8 * size, TOP)), rng.randint(0, TOP)])
        near = lambda: min(TOP, max(0, rng.choice([a ^ rng.randrange(size), a + rng.randint(-size, size), a ^ (1 << rng.randrange(53))])))
        if rng.random() < 0.6: calls.append((S, a, near()))
        elif a < TOP: calls.append((T, a, min(TOP - a, rng.choice([rng.randint(1, 3 * size), rng.randint(1, 1500), rng.randint(1, TOP)]))))
    return calls


rng = random.Random(41)
tests = [
    case("s1", False, 256, [(S, 512, 700), (S, 767, 768), (S, 900, 900), (T, 700, 68), (T, 700, 69), (T, 255, 258)],
         "Page 2 holds 512 to 767. The read of 69 bytes ends at 768, on page 3. The last read has one byte on page 0, all of page 1 and one byte on page 2."),
    case("s2", False, 1, [(S, 6, 6), (S, 6, 7), (T, 6, 1), (T, 6, 5)], "Every byte is a page of its own."),
    case("s3", False, 1024, [(S, 10, 4294967306), (S, 4294967296, 4294968319), (T, 4294967295, 2)],
         "The first two addresses are 2^32 bytes apart. 4294967296 is the first byte of a page and 4294968319 its last. The read has one byte on each side of 4294967296."),
    case("h-zero", True, 2, [(S, 0, 0), (S, 0, 1), (S, 1, 2), (S, 2, 1), (T, 0, 1), (T, 0, 2), (T, 1, 2), (T, 0, 3), (T, 1, 4)]),
    case("h-largest-page", True, 2**52, [(S, 0, 2**52 - 1), (S, 2**52 - 1, 2**52), (S, 2**52, TOP), (S, 0, TOP), (T, 0, 2**52), (T, 0, TOP), (T, 2**52, 5), (T, TOP - 1, 1)]),
    case("h-all-memory", True, 1, [(T, 0, TOP), (T, TOP - 1, 1), (S, TOP - 1, TOP), (S, TOP, TOP), (S, 0, TOP)]),
    case("h-close-but-apart", True, 4096, [(S, 4096 * k - 1, 4096 * k + d) for k in (1, 5, 2**20, 2**40) for d in (-1, 0, 1)]),
]
for k in (0, 1, 6, 12, 21, 31, 32, 45):
    tests.append(case(f"h-page-2-to-{k}", True, 2**k, edges(2**k) + rand(rng, 2**k, 60)))
tests.append(case("h-large", True, 65536, rand(rng, 65536, 1500)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [sum(t["expected"].count(v) for t in tests) for v in (True, False)])
