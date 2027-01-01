"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a list of all routes, and for longer rivers without gates, and wide enough, against
the Motzkin numbers."""
import itertools, json, random, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MOD = 1000000007

@lru_cache(None)
def routes(lanes, length):
    out = []
    for turns in itertools.product((-1, 0, 1), repeat=length - 1):
        route = [0, *itertools.accumulate(turns)]
        if route[-1] == 0 and 0 <= min(route) and max(route) < lanes: out.append(route)
    return out

def brute(lanes, length, gates):
    return sum(all(r[p] == l for l, p in gates) for r in routes(lanes, length)) % MOD

def motzkin(n):
    m = [1, 1]
    for i in range(2, n + 1): m.append(((2 * i + 1) * m[-1] + (3 * i - 3) * m[-2]) // (i + 2))
    return m[n]


def case(id, hidden, lanes, length, gates, explanation=None):
    got = mod.Solution().countRoutes(lanes, length, [list(g) for g in gates])
    if length <= 9: assert got == brute(lanes, length, gates), (id, lanes, length, gates)
    elif not gates and lanes > length // 2: assert got == motzkin(length - 1) % MOD, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countRoutes", "args": [lanes, length, gates]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def on_route(rng, lanes, length, k):
    """k gates on one random route, so that the answer is not 0 before the modulus."""
    lane, route = 0, [0]
    for p in range(1, length):
        lane = rng.choice([l for l in (lane - 1, lane, lane + 1) if 0 <= l < lanes and l <= length - 1 - p])
        route.append(lane)
    gates = [[route[p], p] for p in rng.sample(range(length), k)]
    return gates


rng = random.Random(332)
for _ in range(3000):
    lanes, length = rng.randint(1, 5), rng.randint(1, 9)
    cells = [[l, p] for l in range(lanes) for p in range(length)]
    case("check", True, lanes, length, rng.sample(cells, min(len(cells), rng.randint(0, 3))))
    case("check", True, lanes, length, on_route(rng, lanes, length, rng.randint(0, length)))
tests = [
    case("s1", False, 3, 5, [], "One route stays in lane 0, and eight others leave it at some point and come back. Only one of them reaches lane 2."),
    case("s2", False, 3, 5, [[1, 3], [2, 2]], "Lane 2 at position 2 can only be reached by changing lanes with every stroke, and the same holds for the way back: 0, 1, 2, 1, 0."),
    case("s3", False, 4, 6, [[0, 2], [1, 2]], "Both gates are at position 2, and the kayak can be in only one lane there."),
    case("h-one-cell", True, 1, 1, []),
    case("h-one-cell-gate", True, 1, 1, [[0, 0]]),
    case("h-start-elsewhere", True, 3, 1, [[2, 0]]),
    case("h-one-lane", True, 1, 50, [[0, 20], [0, 49], [0, 0]]),
    case("h-two-lanes", True, 2, 40, [[1, 30], [0, 31], [1, 7]]),
    case("h-gate-at-end", True, 3, 7, [[1, 6]]),
    case("h-out-of-reach", True, 9, 9, [[5, 4]]),
    case("h-steepest", True, 9, 9, [[4, 4]]),
    case("h-gates-too-far-apart", True, 6, 30, [[0, 10], [4, 13]]),
    case("h-wide", True, 4000, 100, [[30, 50]]),
]
for i, (lanes, length, k) in enumerate([(4, 9, 2), (6, 60, 4), (20, 200, 10), (50, 900, 30)]):
    tests.append(case(f"h-rand-{i}", True, lanes, length, on_route(rng, lanes, length, k)))
tests.append(case("h-large-open", True, 632, 632, []))
tests.append(case("h-large-gates", True, 40, 10000, on_route(rng, 40, 10000, 1000)))
tests.append(case("h-large-long", True, 2, 200000, [[1, 100000]]))
assert tests[-1]["expected"] == [pow(2, 199997, MOD)]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
