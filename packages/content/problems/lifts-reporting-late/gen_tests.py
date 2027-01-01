"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search of all reports received so far."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(lifts, delay, bundles):
    log, done, out = [], set(), []
    for bundle in bundles + [None]:
        log += bundle or []
        times = {m for m, _, _ in log}
        ready = sorted(m for m in times - done if bundle is None or m + delay < max(times))
        done |= set(ready)
        out.append([[m] + [([r for a, b, r in log if a == m and b == l] or [-1])[-1] for l in sorted(lifts)] for m in ready])
    return out


def case(id, hidden, lifts, delay, bundles, explanation=None):
    assert 1 <= len(set(lifts)) == len(lifts) <= 20 and all(1 <= len(l) <= 10 and l.isalpha() and l.islower() for l in lifts), id
    assert 0 <= delay <= 10**9 and len(bundles) < 10**4 and sum(map(len, bundles)) <= 5 * 10**4, id
    newest = 0
    for b in bundles:
        assert len(b) <= 1000, id
        for m, l, r in b:
            assert max(0, newest - delay) <= m <= 10**9 and l in lifts and 0 <= r <= 10**6, id
            newest = max(newest, m)
    calls = [{"method": "receive", "args": [[m for m, _, _ in b], [l for _, l, _ in b], [r for _, _, r in b]]} for b in bundles]
    calls.append({"method": "close", "args": []})
    o = mod.LiftBoard(list(lifts), delay)
    got = [getattr(o, c["method"])(*[list(a) for a in c["args"]]) for c in calls]
    if sum(map(len, bundles)) <= 400: assert got == brute(lifts, delay, bundles), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [lifts, delay], "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


NAMES = ["ridge", "bowl", "north", "a", "summit", "glade", "bowls", "east", "tbar", "zeta", "creek", "fox", "gondola", "mid", "quad",
         "pine", "ab", "upper", "lower", "village"]


def rand(rng, n, kinds, delay, step, size, most=300):
    """n reports; the clock moves by up to step per report, and each is up to delay late."""
    lifts = rng.sample(NAMES, kinds)
    now = newest = rng.randint(0, 20)
    bundles, left = [], n
    for _ in range(n):
        if left <= 0: break
        b = []
        for _ in range(min(left, rng.randint(0, size))):
            now += rng.randint(0, step)
            m = now if rng.random() < 0.5 else max(0, newest - delay, now - rng.randint(0, delay))
            newest = max(newest, m)
            b.append((m, rng.choice(lifts), rng.randint(0, most)))
        left -= len(b); bundles.append(b)
    return lifts, delay, bundles


rng = random.Random(521)
for _ in range(1500):
    case("small", True, *rand(rng, rng.randint(1, 15), rng.randint(1, 3), rng.randint(0, 5), rng.randint(0, 3), rng.randint(1, 4)))

T = 10**9
tests = [
    case("s1", False, ["ridge", "bowl", "north"], 2,
         [[(10, "north", 40), (10, "bowl", 7)], [(12, "bowl", 9), (11, "ridge", 3), (10, "north", 42)], [(13, "ridge", 0)], [(15, "north", 5), (13, "bowl", 8)]],
         "Row 10 is finished by minute 13, rows 11 and 12 by minute 15. Closing returns rows 13 and 15."),
    case("s2", False, ["west", "east"], 0, [[(5, "east", 1)], [(5, "west", 2), (6, "west", 3)], [(6, "west", 4), (9, "east", 5)]],
         "With no delay a row is finished as soon as a later minute is reported. Minute 5 goes on in the second bundle, and minute 6 in the third."),
    case("s3", False, ["hut"], 3, [[(8, "hut", 1), (5, "hut", 2), (12, "hut", 3), (9, "hut", 4)], [], [(13, "hut", 6), (10, "hut", 7)]],
         "Minute 12 finishes rows 5 and 8 but not row 9. Minute 13 finishes row 9; row 10 could still change and is returned at the end."),
    case("h-close-only", True, ["b", "a"], 4, []),
    case("h-empty-bundles", True, ["b", "a"], 1, [[], [(0, "a", 0)], [], [(1, "b", 0)], [], [(2, "b", 1)], []]),
    case("h-never-finished", True, ["x", "y"], T, [[(T, "x", 1)], [(0, "y", 2)], [(T, "y", 3), (0, "y", 0)], [(500, "x", 4)]]),
    case("h-far-apart", True, ["x", "y"], 1, [[(0, "x", 10**6)], [(T - 1, "y", 2)], [(T, "y", 3), (T - 1, "x", 9)]]),
    case("h-finished-inside-bundle", True, ["lo", "hi", "mid"], 2, [[(1, "hi", 1), (3, "lo", 1), (1, "mid", 2), (9, "hi", 3), (7, "hi", 4), (20, "lo", 5), (18, "lo", 6), (18, "lo", 7)]]),
]
for i, a in enumerate([(60, 3, 2, 2, 4), (200, 6, 10, 2, 12), (400, 20, 6, 1, 30), (400, 4, 0, 1, 3), (400, 5, 300, 9, 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
late = [[(m, "c", rng.randint(0, 9))] for m in rng.sample(range(10**4, 10**5), 1900)]
tests.append(case("h-large-many-open", True, ["c"], 10**5, late + [[(3 * 10**5 + i, "c", 1)] for i in range(5)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
