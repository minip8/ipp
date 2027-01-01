"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every pair of days."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(out, back, nights):
    return min((a + b for i, a in enumerate(out) for j, b in enumerate(back) if j - i >= nights), default=-1)


def case(id, hidden, out, back, nights, explanation=None):
    got = mod.Solution().cheapestTrip(list(out), list(back), nights)
    if len(out) <= 500: assert got == brute(out, back, nights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "cheapestTrip", "args": [out, back, nights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top):
    return [rng.randint(0, top) for _ in range(n)], [rng.randint(0, top) for _ in range(n)]


rng = random.Random(381)
for _ in range(500):
    n = rng.randint(1, 8)
    args = *rand(rng, n, rng.choice([2, 20])), rng.randint(0, n)
    assert mod.Solution().cheapestTrip(*args) == brute(*args)
n = 15000
# One list gets dearer and the other cheaper over time, with a little noise; each large case uses them in a different role.
rising = [1000 + i // 2 + rng.randint(0, 400) for i in range(n)]
falling = [9000 - i // 2 + rng.randint(0, 400) for i in range(n)]
tests = [
    case("s1", False, [8, 5, 9, 2, 7], [1, 9, 4, 8, 6], 1, "Out on day 3 for 2, home on day 4 for 6."),
    case("s2", False, [6, 3, 7], [9, 4, 5], 0, "Out and home on day 1: 3 + 4."),
    case("s3", False, [4], [4], 1, "There is only one day, so nobody can stay a night."),
    case("h-one-day", True, [4], [5], 0),
    case("h-free", True, [0, 3], [5, 0], 1),
    case("h-too-long", True, [1, 2, 3], [1, 2, 3], 10**5),
    case("h-just-too-long", True, [1, 2, 3], [1, 2, 3], 3),
    case("h-just-fits", True, [7, 1, 1], [1, 1, 8], 2),
    case("h-cheap-out-last", True, [9, 8, 9, 1], [9, 7, 9, 9], 1),
    case("h-cheap-home-first", True, [5, 6, 5, 6], [0, 9, 9, 8], 1),
    case("h-dear", True, [10**6] * 5, [10**6] * 5, 2),
]
for i, (days, top, nights) in enumerate([(10, 9, 0), (30, 50, 1), (200, 1000, 7), (400, 10**6, 150)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, days, top), nights))
tests.append(case("h-large", True, falling, rising, 1))
tests.append(case("h-large-ends", True, rising[:4000], falling[:4000], 2500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
