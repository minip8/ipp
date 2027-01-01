"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against solving every pair's equation of motion for the time at which they are level."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(position, speed):
    met = 0
    for i in range(len(position)):
        for j in range(i):
            if speed[i] != speed[j]:
                t = Fraction(position[j] - position[i], speed[i] - speed[j])
                assert position[i] + t * speed[i] == position[j] + t * speed[j]
                met += t > 0
    return met


def case(id, hidden, position, speed, explanation=None):
    n = len(position)
    assert 1 <= n <= 3 * 10**4 and len(speed) == n and len(set(position)) == n, id
    assert all(0 <= x <= 10**9 for x in position + speed), id
    got = mod.Solution().countMeetings(list(position), list(speed))
    if n <= 300: assert got == brute(position, speed), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countMeetings", "args": [position, speed]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, far, fast):
    return rng.sample(range(far + 1), n), [rng.randint(0, fast) for _ in range(n)]


rng = random.Random(439)
for _ in range(500):
    p, v = rand(rng, rng.randint(1, 8), rng.choice([8, 50]), rng.choice([1, 4, 30]))
    assert mod.Solution().countMeetings(list(p), list(v)) == brute(p, v), (p, v)

N = 13500
tests = [
    case("s1", False, [40, 0, 90, 10], [3, 5, 1, 3], "Barge 1 meets all three others, and barges 0 and 3 each catch barge 2. Barges 0 and 3 never meet."),
    case("s2", False, [5, 20, 12], [0, 7, 2], "The barge in front is the fastest and the one at the back is moored, so every gap only grows."),
    case("s3", False, [1000000000, 999999999, 0], [0, 1, 1], "The moored barge is passed by both others, the second time after 1000000000 minutes. The two moving barges keep their distance."),
    case("h-single", True, [7], [7]),
    case("h-same-speed", True, [3, 1, 2, 9, 4], [6] * 5),
    case("h-moored", True, [3, 1, 2], [0, 0, 0]),
    case("h-all-meet", True, list(range(60)), list(range(60, 0, -1))),
    case("h-all-meet-shuffled-order", True, list(range(60, 0, -1)), list(range(60))),
    case("h-slow-catch", True, [0, 10**9], [10**9, 10**9 - 1]),
    case("h-ties", True, [8, 6, 4, 2, 0, 1, 3, 5, 7], [1, 2, 1, 2, 1, 2, 1, 2, 1]),
]
for i, (n, far, fast) in enumerate([(20, 30, 5), (100, 10**9, 10**9), (300, 400, 12), (300, 10**9, 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, far, fast)))
tests.append(case("h-large-all-meet", True, list(range(6000)), list(range(6000, 0, -1))))
tests.append(case("h-large", True, *rand(rng, N, 10**5 - 1, 999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
