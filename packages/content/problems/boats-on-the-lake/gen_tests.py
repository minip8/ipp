"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a count of the boats in every unit of time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(trips, x):
    out = []
    for t in range(max(b for _, b in trips)):
        if sum(a <= t < b for a, b in trips) == x:
            if out and out[-1][1] == t: out[-1][1] = t + 1
            else: out.append([t, t + 1])
    return out


def case(id, hidden, trips, x, explanation=None):
    got = mod.Solution().exactly([list(t) for t in trips], x)
    if max(b for _, b in trips) <= 2000 and len(trips) <= 500: assert got == brute(trips, x), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "exactly", "args": [trips, x]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, span, longest):
    trips = []
    for _ in range(n):
        a = rng.randint(0, span - 1)
        trips.append([a, min(span, a + rng.randint(1, longest))])
    return trips


rng = random.Random(15)
relay = [[10 * i, 10 * i + 10] for i in range(100)]
rng.shuffle(relay)
tests = [
    case("s1", False, [[3, 8], [1, 5], [12, 15], [5, 9]], 2,
         "Two boats are out from 3 to 5 and, after one has replaced another, from 5 to 8. That makes one period."),
    case("s2", False, [[0, 10], [4, 6], [4, 6]], 1,
         "One boat is out from 0 to 4. Two more then leave together, so the number goes from one to three, and it is one again from 6 to 10."),
    case("s3", False, [[2, 7], [7, 9]], 2, "The first boat is back at 7, the moment the second leaves. There are never two on the lake."),
    case("h-one", True, [[0, 10**9]], 1),
    case("h-x-too-big", True, [[1, 5], [2, 6]], 10**5),
    case("h-all-the-same", True, [[3, 4]] * 50, 50),
    case("h-relay", True, relay, 1),
    case("h-two-for-two", True, [[0, 5], [1, 5], [5, 9], [5, 8], [8, 12]], 2),
    case("h-brief-third", True, [[0, 20], [0, 20], [7, 8], [8, 9], [12, 13]], 2),
    case("h-nested", True, [[i, 199 - i] for i in range(99)], 40),
    case("h-gap", True, [[1, 2], [3, 4], [4, 5], [999999999, 10**9]], 1),
]
for i, (n, span, longest, x) in enumerate([(6, 15, 6, 2), (20, 40, 10, 3), (60, 60, 8, 5), (300, 2000, 40, 3), (400, 300, 5, 4), (500, 1500, 1400, 200)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, span, longest), x))
tests.append(case("h-large", True, rand(rng, 6500, 10**6, 1000), 6))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [len(t["expected"][0]) for t in tests])
