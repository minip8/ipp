"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every way to cut the melody into positions."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(keys, span):
    n, best = len(keys), None
    for bits in range(1 << (n - 1)):
        cuts = [0] + [i for i in range(1, n) if bits >> (i - 1) & 1] + [n]
        parts = [keys[a:b] for a, b in zip(cuts, cuts[1:])]
        if any(len(range(min(p), max(p) + 1)) > span for p in parts): continue
        rank = (len(parts), [-len(p) for p in parts])
        if best is None or rank < best[0]: best = (rank, parts)
    return len(best[1]) - 1, [k - min(p) for p in best[1] for k in p]


def solve(keys, span):
    plan = mod.HandPlan(list(keys), span)
    got = plan.moves(), list(plan.fingers())
    if len(keys) <= 10: assert got == brute(keys, span), (keys, span)
    return got


def case(id, hidden, keys, span, explanation=None, order=("moves", "fingers")):
    keys = list(keys)
    got = dict(zip(("moves", "fingers"), solve(keys, span)))
    t = {"id": id, "hidden": hidden, "ctorArgs": [keys, span], "calls": [{"method": m, "args": []} for m in order], "expected": [got[m] for m in order]}
    if explanation: t["explanation"] = explanation
    return t


def walk(rng, n, step, top):
    """A melody in which neighbouring notes are at most `step` keys apart."""
    key, out = rng.randint(0, top), []
    for _ in range(n):
        key = min(top, max(0, key + rng.randint(-step, step)))
        out.append(key)
    return out


rng = random.Random(317)
for n in range(1, 6):
    for keys in itertools.product(range(5), repeat=n):
        for span in range(1, 6): solve(keys, span)
for _ in range(300):
    solve(walk(rng, rng.randint(6, 10), rng.randint(1, 5), 20), rng.randint(1, 9))

tests = [
    case("s1", False, [62, 64, 60, 65, 67, 64], 5, "Keys 62, 64 and 60 are played with the thumb on 60; keys 65, 67 and 64 with the thumb on 64."),
    case("s2", False, [7, 7, 9, 8, 10, 9], 3,
         "Keys 7 to 9 are in reach for the first four notes. Key 10 needs a move, and the thumb then rests on 9, the lowest key still to come."),
    case("s3", False, [40, 44, 40, 45, 40], 5, "Keys 40 and 44 fit under five fingers, but 40 and 45 do not, so the hand moves before key 45 and again before the last note."),
    case("h-one-note", True, [88], 5),
    case("h-one-finger", True, [3, 3, 4, 4, 4, 3, 5], 1),
    case("h-falling", True, range(30, 0, -1), 7),
    case("h-rising", True, range(1, 31), 7),
    case("h-far-apart", True, [0, 10**9, 0, 10**9 - 1, 0], 10**9),
    case("h-fingers-first", True, [5, 1, 9, 2, 8, 3], 8, order=("fingers", "moves", "fingers", "moves")),
    case("h-lowest-last", True, [14, 13, 14, 12, 14, 11, 14, 10, 14, 9], 5),
    case("h-rand-hand", True, walk(rng, 200, 3, 88), 5),
    case("h-rand-wide", True, walk(rng, 500, 6, 88), 12),
    case("h-rand-jumps", True, [rng.randint(0, 10**9) for _ in range(300)], 6 * 10**8),
    case("h-large", True, walk(rng, 30000, 2, 88), 5),
    case("h-large-one-position", True, range(12000, 0, -1), 12000),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [max(e for e in t["expected"] if isinstance(e, int)) for t in tests])
