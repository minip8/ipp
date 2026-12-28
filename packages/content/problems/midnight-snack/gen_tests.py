"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against moving everybody second by second."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(children, parent, turns, kitchen, seconds):
    at, step = list(children), -1
    for t in range(seconds):
        if t in turns: step = -step
        at = [p if (p - parent) * step > 0 or p == kitchen else p + 1 for p in at]
        parent += step
    return at.count(kitchen)


def case(id, hidden, children, parent, turns, kitchen, seconds, explanation=None):
    a = [children, parent, turns, kitchen, seconds]
    got = mod.Solution().arrivals(list(children), parent, list(turns), kitchen, seconds)
    if seconds <= 1000 and len(children) <= 100: assert got == brute(*a), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "arrivals", "args": a}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, kitchen, seconds):
    return ([rng.randrange(kitchen) for _ in range(n)], rng.randint(0, kitchen),
            sorted(rng.sample(range(seconds + 1), m)), kitchen, seconds)


rng = random.Random(17)
for _ in range(6000):
    s = rng.randint(1, 25)
    a = rand(rng, rng.randint(1, 5), rng.randint(0, min(s, 6)), rng.randint(1, 15), s)
    assert mod.Solution().arrivals(*a) == brute(*a), a

big = 10**9
tests = [
    case("s1", False, [2, 5, 9], 6, [3], 10, 10, "As in the table: the third child arrives in second 0 and the second one in second 9. The first is at 9 at the end."),
    case("s2", False, [0, 3], 3, [], 6, 4,
         "The child at 3 shares the parent's position, is not seen and arrives in second 2. The one at 0 is seen for three seconds, until the parent is at 0 too, and gets to 1."),
    case("s3", False, [1, 4, 7], 2, [0], 8, 6,
         "The parent turns in second 0 and faces right all the time. The children at 4 and 7 stand still until the parent is level with them, after 2 and 5 seconds, and walk alongside from then on. Both are at 8 after six seconds, and the child who started at 1 is at 7."),
    case("h-one-second", True, [4, 4, 4], 4, [], 5, 1),
    case("h-turns-too-late", True, [0, 1], 0, [5, 6, 100], 5, 5),
    case("h-every-second", True, [0, 3, 6, 9, 12], 7, list(range(40)), 14, 40),
    case("h-never-seen", True, [0, big - 1], 0, [], big, big),
    case("h-just-short", True, [0, 1], 0, [], big, big - 1),
    case("h-stare", True, [5, 10, 999], big, [], 1000, big),
    case("h-walk-alongside", True, [100, 200, 300, big - 1], 50, [0], big, big - 50),
    case("h-behind-the-start", True, [0, 1, 2], 1, [500, 900], 600, 950),
]
for i, a in enumerate([(20, 5, 60, 80), (50, 15, 150, 120), (100, 60, 300, 200), (100, 4, 500, 400)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-large", True, *rand(rng, 1000, 500, big, big)),
    case("h-large-few-turns", True, *rand(rng, 1000, 7, big, 8 * 10**8)),
    case("h-large-close-turns", True, [rng.randrange(20000) for _ in range(1000)], 9000, sorted(rng.sample(range(30000), 500)), 30000, 30000),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests:
    s = time.time(); mod.Solution().arrivals(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
