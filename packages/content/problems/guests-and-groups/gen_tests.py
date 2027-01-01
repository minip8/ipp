"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search through the lines in every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(arrivals, departures, name, id):
    column = 1 if name == "guest" else 2
    came = [r for r in arrivals if r[column] == id]
    left = [r for r in departures if r[column] == id]
    if not came: return [0, 0]
    return [sorted(r[0] for r in came)[0], sorted(r[0] for r in left)[-1] if len(left) == len(came) else 0]


def case(id, hidden, arrivals, departures, calls, explanation=None):
    files = [[",".join(map(str, r)) for r in rows] for rows in (arrivals, departures)]
    o = mod.HostelLog(*files)
    got = [getattr(o, name)(arg) for name, arg in calls]
    if len(arrivals) <= 500: assert got == [brute(arrivals, departures, *c) for c in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": files, "calls": [{"method": name, "args": [arg]} for name, arg in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, groups, times, stay, calls):
    """Each guest has left with probability 1 - stay, so large groups need a small one."""
    ids = rng.sample(range(1, 2 * n + 1), n)
    arrivals = [(rng.randint(1, times), g, rng.randint(1, groups)) for g in ids]
    departures = [(rng.randint(t, 2 * times), g, k) for t, g, k in arrivals if rng.random() >= stay]
    rng.shuffle(departures)
    asked = [("guest", rng.randint(1, 2 * n)) if rng.random() < 0.4 else ("group", rng.randint(1, groups + 1)) for _ in range(calls)]
    return arrivals, departures, asked


def everyone(ids, groups):
    return [("guest", i) for i in ids] + [("group", i) for i in groups]


rng = random.Random(247)
B = 10**9
tests = [
    case("s1", False, [(540, 17, 3), (500, 21, 3), (610, 8, 5)], [(900, 21, 3), (700, 8, 5)],
         [("guest", 21), ("guest", 17), ("group", 3), ("group", 5), ("guest", 3)],
         "Guest 17 has not left, so group 3 has no end yet. There is no guest 3; the 3 in the lines is a group."),
    case("s2", False, [(30, 1, 1), (10, 2, 1), (20, 3, 1)], [(50, 2, 1), (90, 3, 1), (60, 1, 1)], everyone([1, 2, 3], [1, 2]),
         "All three guests of group 1 have left: the earliest arrival is 10 and the latest departure is 90."),
    case("s3", False, [(1000, 5, 9), (540, 6, 9)], [], everyone([5, 6], [9]),
         "Nobody has left. The group starts at 540, the smaller of the two numbers."),
    case("h-one", True, [(1, 1, 1)], [(1, 1, 1)], everyone([1, 2], [1, 2])),
    case("h-shared-ids", True, [(5, 1, 2), (6, 2, 1)], [(8, 1, 2)], everyone([1, 2], [1, 2])),
    case("h-largest", True, [(B, B, B), (B - 1, B - 1, B)], [(B, B, B), (B, B - 1, B)], everyone([B, B - 1, 1], [B, B - 1])),
    case("h-last-leaver-not-last-arrival", True, [(10, 4, 7), (20, 5, 7), (30, 6, 7)], [(100, 4, 7), (40, 6, 7), (35, 5, 7)], everyone([4, 5, 6], [7])),
    case("h-first-still-there", True, [(10, 4, 7), (20, 5, 7), (30, 6, 7), (15, 9, 8)], [(50, 6, 7), (60, 5, 7), (15, 9, 8)], everyone([4, 5, 6, 9], [7, 8])),
    case("h-digits", True, [(99, 1, 1), (100, 2, 1), (9, 3, 2), (1000, 4, 2)], [(1000, 1, 1), (999, 2, 1), (20000, 3, 2), (3000, 4, 2)], everyone([1, 2, 3, 4], [1, 2])),
    case("h-repeat-questions", True, [(3, 1, 1), (2, 2, 1)], [(4, 1, 1)], [("group", 1), ("group", 2), ("group", 1), ("guest", 7), ("guest", 7), ("group", 7), ("guest", 2)]),
]
for i, a in enumerate([(10, 4, 50, 0.2, 20), (60, 25, 100, 0.2, 80), (300, 100, 1000, 0.1, 200), (500, 5, B // 2, 0.002, 150)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1200, 400, B // 2, 0.1, 400)))
big = [(rng.randint(1, 999), i, 1) for i in range(1, 3001)]
tests.append(case("h-large-group", True, big, [(t + rng.randint(0, 999), g, k) for t, g, k in reversed(big)], [("group", 1)] * 200))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
