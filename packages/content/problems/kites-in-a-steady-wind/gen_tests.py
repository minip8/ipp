"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a replay of the accepted calls for every inspection."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
NAMES = {"f": "fly", "l": "land", "w": "setLayer", "i": "inspect"}

def brute(ours, limit, rest, calls):
    log, out = [(0, None)], []  # accepted calls as (time, call)

    def last(upto, kind, key):
        return next((i for i in range(upto, 0, -1) if log[i][1][0] in kind and log[i][1][2] == key), 0)

    def height(upto, kite):
        i = last(upto, "fl", kite)
        return log[i][1][3] if i and log[i][1][0] == "f" else None

    def strength(upto, h):
        i = last(upto, "w", h)
        return log[i][1][3] if i else 0

    def steady(kite, now):
        h = height(len(log) - 1, kite)
        start = last(len(log) - 1, "f", kite)
        if h is None or now - log[start][0] < rest: return False
        for i in range(start, len(log)):
            wind = sum(strength(i, a) * 10000 // (10000 + (h - a) ** 2) for a in {c[2] for _, c in log[1:] if c[0] == "w"})
            if wind > limit and (i + 1 == len(log) or now - log[i + 1][0] < rest): return False
        return True

    for c in calls:
        kind, time, now = c[0], c[1], len(log) - 1
        ok = time >= log[-1][0]
        if kind == "f": ok = ok and height(now, c[2]) != c[3]
        if kind == "l": ok = ok and height(now, c[2]) is not None
        if kind == "w": ok = ok and strength(now, c[2]) != c[3]
        if kind != "i": out.append(ok)
        elif not ok: out.append([])
        else:
            up = [(height(now, k), k) for k in {c[2] for _, c in log[1:] if c[0] == "f"} if steady(k, time)]
            rivals = [h for h, k in up if k not in ours]
            out.append([k for h, k in sorted(up, key=lambda x: (-x[0], x[1])) if k in ours and rivals and h >= max(rivals)])
        if ok: log.append((time, c))
    return out


def case(id, hidden, ours, limit, rest, calls, explanation=None):
    assert len(set(ours)) == len(ours) <= 300 and 0 <= limit <= 10**6 and 1 <= rest <= 10**9 and 1 <= len(calls) <= 4000
    assert all(0 <= c[1] <= 10**9 for c in calls)
    assert all(1 <= c[2] <= 10**9 for c in calls if c[0] in "fl") and all(1 <= k <= 10**9 for k in ours)
    assert all(1 <= c[3] <= 10**4 for c in calls if c[0] == "f")
    assert all(1 <= c[2] <= 10**4 and 0 <= c[3] <= 10**6 for c in calls if c[0] == "w")
    assert len({c[2] for c in calls if c[0] in "fl"} | set(ours)) <= 300 and len({c[2] for c in calls if c[0] == "w"}) <= 100
    o = mod.KiteField(list(ours), limit, rest)
    got = [getattr(o, NAMES[c[0]])(*c[1:]) for c in calls]
    if len(calls) <= 150: assert got == brute(ours, limit, rest, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [ours, limit, rest],
         "calls": [{"method": NAMES[c[0]], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, kites, heights, layers, strongest, limit, rest, gap, weights):
    numbers = rng.sample(range(1, 10 * kites), kites)
    levels, centres = rng.sample(range(1, heights + 1), min(heights, kites)), rng.sample(range(1, heights + 1), layers)
    time, calls = 0, []
    for _ in range(n):
        time += rng.randint(0, gap)
        at = max(0, time - rng.randint(1, 2 * gap)) if rng.random() < 0.05 else time
        kind = rng.choices("flwi", weights)[0]
        if kind == "f": calls.append(("f", at, rng.choice(numbers), rng.choice(levels)))
        elif kind == "l": calls.append(("l", at, rng.choice(numbers)))
        elif kind == "w": calls.append(("w", at, rng.choice(centres), rng.choice([0, rng.randint(0, strongest)])))
        else: calls.append(("i", at))
    return sorted(numbers[:(kites + 1) // 2]), limit, rest, calls


rng = random.Random(24)
M = 10**9
tests = [
    case("s1", False, [1, 2], 15, 300,
         [("f", 0, 1, 200), ("f", 0, 9, 150), ("i", 299), ("i", 300), ("w", 400, 250, 20), ("i", 400), ("f", 450, 2, 150),
          ("i", 750), ("w", 800, 250, 0), ("f", 790, 2, 500), ("i", 1099), ("i", 1100)],
         "The layer at 250 blows with 20 * 10000 / 12500 = 16 at height 200, above the limit of 15, and with 10 at height 150. It is gone at 800, so kite 1 is steady again at 1100."),
    case("s2", False, [5, 3], 10, 60,
         [("f", 0, 5, 100), ("f", 0, 3, 100), ("i", 60), ("f", 60, 8, 100), ("i", 119), ("i", 120), ("f", 130, 8, 101), ("i", 189), ("i", 190)],
         "Without a steady rival the list is empty. At 120 rival 8 is steady at the same height as 3 and 5. After its move it has to wait again until 190, and then hangs higher than both."),
    case("s3", False, [1], 0, 10,
         [("l", 5, 1), ("f", 3, 1, 50), ("f", 3, 2, 40), ("f", 9, 1, 50), ("w", 4, 50, 0), ("w", 4, 5000, 1), ("i", 13), ("i", 12), ("w", 13, 50, 1), ("w", 13, 50, 0), ("i", 22), ("i", 23)],
         "Landing a kite that is on the ground is rejected and does not move the clock, so the call at 3 is accepted. Flying to the same height and setting strength 0 where there is no layer are rejected too. The weak layer at 5000 is rounded down to 0 near the kites. At 13 a layer comes and goes within one second, and the wait starts again."),
    case("h-empty-beach", True, [], 5, 1, [("i", 0), ("l", 0, 4), ("f", 0, 4, 1), ("i", 1), ("i", 0), ("w", 1, 1, 6), ("i", 2)]),
    case("h-still-calm", True, [1], 20, 100, [("f", 0, 1, 500), ("f", 0, 2, 300), ("w", 90, 500, 20), ("i", 100), ("w", 101, 500, 21), ("i", 101), ("w", 102, 500, 30), ("w", 110, 500, 20), ("w", 150, 500, 5), ("i", 209), ("i", 210)]),
    case("h-into-the-storm", True, [1, 2], 9, 50, [("w", 0, 400, 10), ("f", 0, 7, 100), ("f", 5, 1, 400), ("i", 100), ("f", 100, 2, 400), ("w", 120, 400, 9), ("i", 169), ("i", 170), ("l", 175, 1), ("l", 175, 2), ("f", 180, 1, 400), ("i", 229), ("i", 230), ("l", 231, 7), ("i", 231)]),
    case("h-round-each", True, [1], 0, 1, [("f", 0, 1, 100), ("f", 0, 2, 50), ("w", 0, 200, 1), ("w", 0, 1, 1), ("i", 1), ("w", 1, 99, 1), ("i", 2)]),
    case("h-late-and-strong", True, [M], 10**6, M, [("f", 0, M, 10**4), ("f", 0, 1, 1), ("w", 0, 10**4, 10**6), ("i", M), ("w", M, 9999, 10**6), ("i", M)]),
]
for i, a in enumerate([(40, 4, 6, 3, 12, 8, 6, 3, (3, 1, 2, 4)), (100, 6, 300, 4, 30, 15, 12, 4, (2, 1, 3, 5)), (150, 10, 400, 5, 40, 30, 20, 3, (2, 1, 3, 5)),
                       (150, 20, 30, 2, 30, 20, 8, 2, (5, 1, 2, 5)), (150, 12, 1000, 8, 60, 20, 15, 3, (2, 0, 4, 4))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
full = [("f", 0, k, 30 * k) for k in range(1, 301)] + [("w", 0, 100 * a, 300) for a in range(1, 101)]
_, limit, rest, calls = rand(rng, 1400, 300, 10**4, 100, 600, 450, 60, 3, (1, 0, 8, 3))
calls = [c if c[0] != "w" else ("w", c[1], rng.randint(1, 100) * 100, c[3]) for c in calls]
calls = [c if c[0] != "f" else ("f", c[1], rng.randint(1, 300), c[3]) for c in calls]
tests.append(case("h-large", True, list(range(2, 301, 2)), limit, rest, full + calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
