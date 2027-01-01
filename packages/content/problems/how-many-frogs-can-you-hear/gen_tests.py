"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against asking every pond on every square."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, ponds):
    return [[sum(f for a, b, reach, f in ponds if max(abs(a - r), abs(b - c)) <= reach) for c in range(n)] for r in range(n)]


def case(id, hidden, n, ponds, explanation=None):
    assert 1 <= n <= 200 and len(ponds) <= 10**4, id
    assert all(0 <= r < n and 0 <= c < n and 0 <= reach <= 10**9 and 1 <= f <= 10**4 for r, c, reach, f in ponds), id
    got = mod.Solution().frogsHeard(n, [list(p) for p in ponds])
    if n * n * len(ponds) <= 10**6: assert got == brute(n, ponds), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "frogsHeard", "args": [n, ponds]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, low, high, frogs):
    return n, [[rng.randrange(n), rng.randrange(n), rng.randint(low, high), rng.randint(1, frogs)] for _ in range(m)]


rng = random.Random(197)
tests = [
    case("s1", False, 4, [[1, 1, 1, 5], [3, 2, 1, 2], [0, 3, 0, 4]], "The first two blocks share the squares (2, 1) and (2, 2), where 5 + 2 = 7 frogs are heard."),
    case("s2", False, 3, [[0, 0, 1, 3], [0, 0, 1, 4], [2, 2, 9, 1]], "Two ponds on the same corner square are heard together on four squares. The last pond is heard everywhere."),
    case("s3", False, 2, [], "Without ponds it is quiet."),
    case("h-one-square", True, 1, [[0, 0, 0, 7], [0, 0, 10**9, 10**4]]),
    case("h-far-reach", True, 5, [[0, 4, 10**9, 1], [4, 0, 4, 20], [2, 2, 3, 300]]),
    case("h-corners", True, 6, [[0, 0, 2, 1], [0, 5, 2, 20], [5, 0, 2, 300], [5, 5, 2, 4000]]),
    case("h-edges", True, 5, [[0, 2, 1, 1], [2, 0, 1, 20], [4, 2, 1, 300], [2, 4, 1, 4000]]),
    case("h-reach-zero", True, 4, [[r, c, 0, 4 * r + c + 1] for r in range(4) for c in range(4)]),
    case("h-reaches-last-line", True, 5, [[2, 2, 2, 5], [1, 1, 2, 7], [3, 3, 1, 9]]),
]
for i, a in enumerate([(4, 3, 0, 2, 9), (8, 6, 0, 4, 9), (15, 40, 0, 5, 100), (30, 200, 0, 30, 1000), (50, 300, 0, 3, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-all-loud", True, 20, [[10, 10, 10**9, 10**4]] * 1500))
tests.append(case("h-large", True, *rand(rng, 100, 3200, 50, 100, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
