"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over all cars and the largest overlap."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(rentals):
    back, res = [], [0] * len(rentals)
    for i in sorted(range(len(rentals)), key=lambda i: (rentals[i][0], i)):
        p, d = rentals[i]
        k = next((k for k, t in enumerate(back) if t <= p), None)
        if k is None:
            back.append(0); k = len(back) - 1
        back[k] = d; res[i] = k + 1
    assert max(res) == max(sum(a <= p < b for a, b in rentals) for p, _ in rentals)
    return res


def case(id, hidden, rentals, explanation=None):
    got = mod.Solution().assignCars([list(r) for r in rentals])
    if len(rentals) <= 500: assert got == brute(rentals), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "assignCars", "args": [rentals]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, span, longest):
    return [[p, p + rng.randint(1, longest)] for p in (rng.randint(0, span) for _ in range(n))]


rng = random.Random(1)
tests = [
    case("s1", False, [[1, 5], [2, 4], [4, 6], [5, 7]], "Car 2 is back at time 4 and car 1 at time 5, just in time for bookings 2 and 3."),
    case("s2", False, [[5, 9], [1, 3], [2, 8], [3, 4]], "By pickup time the order is bookings 1, 2, 3, 0. Car 1 returns at 3 for booking 3 and at 4 for booking 0."),
    case("s3", False, [[0, 10], [0, 2], [0, 3], [5, 6]], "At time 5 cars 2 and 3 are both free; the lower number goes out."),
    case("h-one", True, [[0, 1]]),
    case("h-chain", True, [[i, i + 1] for i in range(50)]),
    case("h-same", True, [[7, 9]] * 40),
    case("h-late-low", True, [[0, 9], [0, 3], [0, 2], [9, 10], [9, 11], [9, 12]]),
]
for i, (n, span, longest) in enumerate([(8, 10, 5), (30, 20, 8), (100, 50, 60), (400, 1000, 20), (500, 100, 100)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, span, longest)))
tests.append(case("h-large", True, rand(rng, 7000, 10**9 - 10**6, 10**6)))
tests.append(case("h-large-overlap", True, [[i, 10**9 - i] for i in range(7000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
