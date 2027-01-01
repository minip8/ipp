"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against finding each shelf's front first and filtering the rest afterwards, with lists only."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(shelves, front):
    fronts, out = [], []
    for shelf, places in zip(shelves, front):
        # First places with a podcast that is new on this shelf and in no earlier front.
        fresh = [j for j, p in enumerate(shelf) if p not in shelf[:j] and not any(p in f for f in fronts)]
        mine = fresh[:max(places, 0)]
        if places <= 0: cut = 0
        elif len(mine) < places: cut = len(shelf)
        else: cut = mine[-1] + 1
        head, tail = [shelf[j] for j in mine], shelf[cut:]
        out.append(head + [p for j, p in enumerate(tail) if p not in head and p not in tail[:j]])
        if places > 0: fronts.append(head)
    return out


def case(id, hidden, shelves, front, explanation=None, check=True):
    got = mod.Solution().arrange([list(s) for s in shelves], list(front))
    if check: assert got == brute(shelves, front), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "arrange", "args": [shelves, front]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(12)
def rand(n, longest, ids, most, pinned=0.2):
    shelves = [[rng.randint(1, ids) for _ in range(rng.randint(0, longest))] for _ in range(n)]
    return shelves, [-1 if rng.random() < pinned else rng.randint(0, most) for _ in range(n)]


for _ in range(3000):
    a = rand(rng.randint(1, 5), 8, rng.randint(1, 9), 4)
    assert mod.Solution().arrange(*a) == brute(*a), a

pool = rng.sample(range(1, 50000), 6500)
tests = [
    case("s1", False, [[4, 7, 4, 9], [7, 2, 7, 5, 7, 9], [4, 8, 4], [9, 8, 5, 2, 6]], [2, 2, -1, 2],
         "Shelf 1 skips 7 until 2 and 5 fill its front, then keeps the next 7. Shelf 2 is pinned. 9 and 8 are in no earlier front, so they fill the front of shelf 3."),
    case("s2", False, [[3, 1], [1, 3, 1], [1, 6, 3]], [5, 1, 2],
         "3 and 1 are both in the front of shelf 0. Shelf 1 finds nothing else for its front and stays empty. Shelf 2 keeps only 6, and its front never fills."),
    case("s3", False, [[5, 5, 6], [5, 6]], [0, 1], "Shelf 0 has no front, so it only drops its own repeat and 5 is still free for the front of shelf 1."),
    case("h-empty-shelves", True, [[], [1], [], [1]], [3, 1, -1, 1]),
    case("h-pinned-first", True, [[1, 2, 3], [1, 2, 3], [1, 2, 3]], [-1, 2, 2]),
    case("h-pinned-after", True, [[1, 2, 3], [3, 2, 1, 2], [3, 2, 1]], [3, -1, 1]),
    case("h-back-after-front", True, [[8, 9], [8, 1, 8, 9, 8, 1], [9, 8, 2, 9, 8]], [2, 1, 1]),
    case("h-behind-front-is-free", True, [[1, 2, 3, 4], [2, 3, 4, 1], [3, 4, 1, 2], [4, 1, 2, 3], [1, 2, 3, 4]], [1, 1, 1, 1, 1]),
    case("h-one-podcast", True, [[10**9] * 6, [10**9] * 4, [10**9]], [1, 2, -1]),
    case("h-front-too-big", True, [[1, 2, 1], [2, 3, 2], [3, 4, 4, 1]], [10**5, 3, 10**5]),
    case("h-rand-small", True, *rand(12, 10, 15, 4)),
    case("h-rand-few-ids", True, *rand(40, 15, 12, 3)),
    case("h-rand-mid", True, *rand(80, 25, 120, 6)),
    case("h-rand-no-pins", True, *rand(100, 20, 400, 8, 0)),
    case("h-many-shelves", True, *rand(1200, 4, 3000, 3)),
    case("h-large", True, [pool, pool[::-1] + pool[:500]], [6400, 60], check=False),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
