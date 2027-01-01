"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting the stations at every kilometre."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def check(stations):
    got = mod.Solution().bestKilometre([list(s) for s in stations])
    low, high = min(p - r for p, r in stations), max(p + r for p, r in stations)
    if (high - low) * len(stations) <= 10**6:
        heard = [sum(abs(km - p) <= r for p, r in stations) for km in range(low, high + 1)]
        assert got == low + heard.index(max(heard)), stations
    return got


def case(id, hidden, stations, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestKilometre", "args": [stations]}], "expected": [check(stations)]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, span, reach):
    return [[rng.randint(-span, span), rng.randint(0, reach)] for _ in range(n)]


rng = random.Random(33)
for _ in range(500):
    check(rand(rng, rng.randint(1, 8), rng.choice([3, 12, 40]), rng.choice([0, 2, 10])))
B = 10**9
tests = [
    case("s1", False, [[4, 3], [9, 2], [6, 1], [-5, 4]], "Kilometre 7 is the last one for two of the stations and the first one for a third."),
    case("s2", False, [[10, 1], [0, 2]], "No kilometre hears both. One station is heard from -2 to 2 and from 9 to 11, and -2 is the smallest of those."),
    case("s3", False, [[3, 1], [5, 0], [5, 0]], "Two stations are heard at kilometre 5 and nowhere else. The third is heard only from 2 to 4."),
    case("h-one", True, [[-B, B]]),
    case("h-far-right", True, [[B, B], [B, 0], [-B, 3]]),
    case("h-relay", True, [[5, 5], [16, 5], [27, 5], [38, 5]]),
    case("h-swap", True, [[0, 4], [2, 2], [8, 3], [9, 4], [5, 0]]),
    case("h-nested", True, [[0, r] for r in range(50)]),
    case("h-all-negative", True, [[-90, 5], [-80, 5], [-60, 20]]),
    case("h-same", True, [[-7, 2]] * 40),
]
for i, a in enumerate([(5, 10, 4), (30, 60, 8), (200, 1000, 60), (900, 500, 30), (1000, B, B), (1000, 10**6, 2000)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 6000, B, 10**7)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
